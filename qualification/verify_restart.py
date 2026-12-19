import json, os, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path
root = Path(__file__).resolve().parents[2]
prior = json.loads((root / 'evidence' / 'v65' / 'integration-qualification.json').read_text(encoding='utf-8'))
slug = prior['synthetic_fixture']['slug']
base = 'http://127.0.0.1:3100'
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def get(path, method='GET', payload=None, token=None):
    data = json.dumps(payload).encode() if payload is not None else None
    headers = {'Accept':'application/json,text/html'}
    if data is not None: headers['Content-Type']='application/json'
    if token: headers['Authorization']='JWT '+token
    req=urllib.request.Request(base+path,data=data,headers=headers,method=method)
    try:
        with opener.open(req,timeout=60) as r: return r.status,r.read().decode('utf-8',errors='replace')
    except urllib.error.HTTPError as e: return e.code,e.read().decode('utf-8',errors='replace')
checks=[]
for attempt in range(12):
    status,html=get('/pages/'+urllib.parse.quote(slug))
    if status==200: break
    time.sleep(2)
checks.append({'name':'content_after_postgres_and_app_restart','passed':status==200 and slug in html,'status':status})
query=urllib.parse.urlencode({'where[slug][equals]':slug})
status,body=get('/api/pages?'+query)
try: docs=json.loads(body).get('docs',[])
except Exception: docs=[]
checks.append({'name':'api_record_after_restart','passed':status==200 and any(d.get('slug')==slug for d in docs),'status':status})
status,login=get('/api/users/login','POST',{'email':os.environ.get('BEHSAN_V65_TEST_EMAIL'),'password':os.environ.get('BEHSAN_V65_TEST_PASSWORD')})
try: token=json.loads(login).get('token')
except Exception: token=None
checks.append({'name':'authentication_after_restart','passed':status==200 and bool(token),'status':status})
result={'schema_version':'1.0','candidate':'successor-v65/behsan-v65-integration','database_restarted':True,'application_restarted':True,'fixture_slug':slug,'tests':checks,'passed':all(c['passed'] for c in checks)}
out=root/'evidence'/'v65'/'restart-persistence.json'
out.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=False))
if not result['passed']: raise SystemExit(1)
