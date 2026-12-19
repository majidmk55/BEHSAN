import json, os, pathlib, secrets, shutil, socket, subprocess, time, urllib.request, datetime, tempfile
W=pathlib.Path(__file__).resolve().parents[1]
P=W.parent
BIN=pathlib.Path(os.environ['BEHSAN_PG_BIN']).resolve()
NODE=pathlib.Path(os.environ.get('BEHSAN_NODE') or shutil.which('node') or '').resolve()
if not NODE.is_file(): raise RuntimeError('Set BEHSAN_NODE to the Node executable')
E=W/'evidence'; E.mkdir(exist_ok=True)
base=W/'qa-runtime';base.mkdir(exist_ok=True)
tmp=pathlib.Path(tempfile.mkdtemp(prefix='isolated-',dir=base)).resolve()
if tmp.parent!=base.resolve() or not tmp.name.startswith('isolated-'): raise RuntimeError('Unsafe temporary directory')
data=tmp/'data'
bootstrap=secrets.token_urlsafe(36); password=secrets.token_urlsafe(36); secret=secrets.token_hex(48)
db='behsan_qa_'+secrets.token_hex(6); role='behsan_qa_runner'
def port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0));return s.getsockname()[1]
pgport=port(); webport=port()
while webport==pgport: webport=port()
env=os.environ.copy()
for key in list(env):
    if key.startswith(('PG','PAYLOAD_','DATABASE_','BEHSAN_')): env.pop(key,None)
env.update(PATH=str(NODE.parent)+os.pathsep+env.get('PATH',''),NEXT_TELEMETRY_DISABLED='1')
dsn=f'postgresql://{role}:{password}@127.0.0.1:{pgport}/{db}'
def clean(s):
    for x in (dsn,bootstrap,password,secret): s=s.replace(x,'[REDACTED]')
    return s
def log(s):
    with (E/'qa-run.log').open('a',encoding='utf8') as f: f.write(datetime.datetime.now(datetime.timezone.utc).isoformat()+' '+clean(s)+'\n')
def run(label,args,env2=None,stdin=None,timeout=240):
    log('START '+label)
    if label == 'start loopback PostgreSQL':
        # The Windows daemon can inherit a pipe and keep communicate() open.
        r=subprocess.run([str(x) for x in args],cwd=W,env=env2 or env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=timeout,text=True)
        r.stdout=''
    else:
        r=subprocess.run([str(x) for x in args],cwd=W,env=env2 or env,input=stdin,text=True,encoding='utf8',errors='replace',stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=timeout)
    log(clean(r.stdout));log('EXIT '+label+' '+str(r.returncode))
    if r.returncode: raise RuntimeError(label+' failed '+str(r.returncode))
    return r.stdout.strip()
def sql(query, user='qa_bootstrap', pw=bootstrap, database='postgres'):
    e=env|{'PGPASSWORD':pw}
    return run('psql '+database,[BIN/'psql.exe','-X','-qAt','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p',str(pgport),'-U',user,'-d',database],e,query)
started=False; server=None; serverlog=tmp/'next.log'
try:
    pwfile=tmp/'bootstrap-password.tmp'
    try:
        pwfile.write_text(bootstrap+'\n',encoding='utf8')
        run('initdb fresh cluster',[BIN/'initdb.exe','-D',data,'--encoding=UTF8','--locale=C','--auth=scram-sha-256','--username=qa_bootstrap','--pwfile='+str(pwfile)])
    finally:
        if pwfile.exists(): pwfile.unlink()
    run('start loopback PostgreSQL',[BIN/'pg_ctl.exe','-D',data,'-l',tmp/'postgres.log','-o',f'-h 127.0.0.1 -p {pgport}','-w','start'])
    started=True
    actual=sql('SHOW data_directory;')
    if pathlib.Path(actual).resolve()!=data.resolve(): raise RuntimeError('Unexpected cluster directory')
    sql("CREATE ROLE "+role+" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD '"+password+"';")
    sql('CREATE DATABASE '+db+' OWNER '+role+';')
    identity=json.loads(sql("SELECT json_build_object('database',current_database(),'role',current_user,'address',host(inet_server_addr()),'port',inet_server_port(),'superuser',rolsuper,'createdb',rolcreatedb,'createrole',rolcreaterole,'owner',(SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database()),'user_tables',(SELECT count(*) FROM pg_tables WHERE schemaname='public')) FROM pg_roles WHERE rolname=current_user;",role,password,db))
    if identity!=dict(database=db,role=role,address='127.0.0.1',port=pgport,superuser=False,createdb=False,createrole=False,owner=role,user_tables=0): raise RuntimeError('Database isolation verification failed')
    (E/'database-identity.json').write_text(json.dumps(identity,indent=2),encoding='utf8')
    log('VERIFIED new empty database, dedicated nonprivileged owner, loopback and cluster directory')
    appenv=env|{'DATABASE_URL':dsn,'PAYLOAD_SECRET':secret,'PAYLOAD_CONFIG_PATH':str(W/'src/payload.config.ts'),'NODE_ENV':'development','BEHSAN_LOCAL_ORIGIN':f'http://127.0.0.1:{webport}','BEHSAN_QA_DB':db}
    run('apply existing migrations to verified disposable database',[NODE,'node_modules/payload/bin.js','migrate'],appenv,timeout=300)
    run('migration status',[NODE,'node_modules/payload/bin.js','migrate:status'],appenv)
    prod=appenv|{'NODE_ENV':'production'}
    with serverlog.open('w',encoding='utf8') as f:
        server=subprocess.Popen([str(NODE),'node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',str(webport)],cwd=W,env=prod,stdout=f,stderr=subprocess.STDOUT)
        opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        for _ in range(60):
            if server.poll() is not None: raise RuntimeError('Next server stopped')
            try:
                if opener.open(f'http://127.0.0.1:{webport}/robots.txt',timeout=2).status==200: break
            except OSError: time.sleep(1)
        else: raise RuntimeError('Next startup timeout')
        log('VERIFIED Next production server on loopback')
        run('synthetic CMS HTTP lifecycle',[NODE,'node_modules/tsx/dist/cli.mjs','qa/qualify.mts'],prod,timeout=300)
finally:
    if server is not None and server.poll() is None:
        server.terminate()
        try: server.wait(timeout=15)
        except subprocess.TimeoutExpired: server.kill();server.wait()
    pidfile=data/'postmaster.pid'
    if pidfile.exists():
        lines=pidfile.read_text(encoding='utf8').splitlines()
        if len(lines)<2 or pathlib.Path(lines[1]).resolve()!=data.resolve():
            log('Unverified postmaster identity; preserving directory')
            started=False
            unknown_server=True
        else:
            started=True
            unknown_server=False
    else:
        unknown_server=False
    stopped=not started and not unknown_server
    if started:
        try:
            run('stop owned PostgreSQL cluster',[BIN/'pg_ctl.exe','-D',data,'-m','fast','-w','stop'])
            stopped=True
        except Exception as e: log('STOP FAILED '+repr(e))
    for f in (serverlog,tmp/'postgres.log'):
        if f.exists(): (E/f.name).write_text(clean(f.read_text(encoding='utf8',errors='replace')),encoding='utf8')
    if stopped:
        if tmp.parent!=base.resolve() or not tmp.name.startswith('isolated-'): raise RuntimeError('Unsafe temporary directory')
        shutil.rmtree(tmp)
        log('Removed only the newly created disposable cluster')
    else: log('Preserved cluster after stop failure: '+str(tmp))

