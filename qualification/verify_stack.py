import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

root = Path(__file__).resolve().parents[2]
evidence = root / 'evidence' / 'v65' / 'integration-qualification.json'
base = 'http://127.0.0.1:3100'
email = os.environ.get('BEHSAN_V65_TEST_EMAIL', '')
password = os.environ.get('BEHSAN_V65_TEST_PASSWORD', '')
if not email or not password:
    raise SystemExit('Synthetic local test identity env vars are required.')
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
checks = []

def request(path, method='GET', payload=None, token=None):
    headers = {'Accept': 'application/json, text/html'}
    data = None
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        headers['Content-Type'] = 'application/json'
    if token:
        headers['Authorization'] = f'JWT {token}'
    req = urllib.request.Request(base + path, data=data, headers=headers, method=method)
    try:
        with opener.open(req, timeout=60) as response:
            raw = response.read()
            return response.status, raw.decode('utf-8', errors='replace'), response.headers
    except urllib.error.HTTPError as error:
        raw = error.read()
        return error.code, raw.decode('utf-8', errors='replace'), error.headers

def record(name, passed, status=None, note=None):
    checks.append({'name': name, 'passed': bool(passed), 'status': status, 'note': note})

# Readiness can return a transient error while Next compiles the first request.
for attempt in range(12):
    try:
        code, html, _ = request('/')
        if code == 200:
            break
    except Exception:
        pass
    time.sleep(2)
record('loopback_home_200', code == 200, code)
record('persian_rtl_metadata', 'lang="fa"' in html and 'dir="rtl"' in html, code)
record('private_noindex', 'noindex, nofollow' in html, code)
record('persian_home_render', 'سلامت در کنار شما' in html, code)
admin_code, admin_html, _ = request('/admin')
record('payload_admin_route', admin_code == 200, admin_code)
unauth_code, _, _ = request('/api/pages', 'POST', {'title': 'بدون مجوز', 'slug': 'unauthorized-test', 'body': 'synthetic', 'visibility': 'preview'})
record('unauthorized_write_blocked', unauth_code in (401, 403), unauth_code)
login_code, login_text, _ = request('/api/users/login', 'POST', {'email': email, 'password': password})
try:
    login = json.loads(login_text)
except Exception:
    login = {}
token = login.get('token')
record('payload_authentication', login_code == 200 and bool(token), login_code)
me_code, me_text, _ = request('/api/users/me', token=token) if token else (0, '', {})
try:
    me = json.loads(me_text)
except Exception:
    me = {}
record('authenticated_identity', me_code == 200 and (me.get('user') or {}).get('email') == email, me_code)
slug = 'qa-v65-' + uuid.uuid4().hex[:12]
fixture = {
    'title': 'صفحهٔ آزمایشی یکپارچگی',
    'slug': slug,
    'body': 'این متن ساختگی و فقط برای آزمون محلیِ چرخهٔ CMS است؛ ادعای پزشکی یا خدمت واقعی نیست.',
    'visibility': 'preview',
}
create_code, created_text, _ = request('/api/pages', 'POST', fixture, token=token) if token else (0, '', {})
try:
    created = json.loads(created_text)
except Exception:
    created = {}
doc = created.get('doc') or created
record('authenticated_content_create', create_code in (200, 201) and bool(doc.get('id')), create_code)
public_query = urllib.parse.urlencode({'where[slug][equals]': slug})
list_code, list_text, _ = request('/api/pages?' + public_query)
try:
    listing = json.loads(list_text)
except Exception:
    listing = {}
record('public_preview_api_read', list_code == 200 and any(item.get('slug') == slug for item in listing.get('docs', [])), list_code)
page_code, page_html, _ = request('/pages/' + urllib.parse.quote(slug))
record('rendered_persian_page', page_code == 200 and fixture['title'] in page_html and fixture['body'] in page_html, page_code)
record('rendered_page_noindex', page_code == 200 and 'noindex, nofollow' in page_html, page_code)
result = {
    'schema_version': '1.0',
    'candidate': 'successor-v65/behsan-v65-integration',
    'base': base,
    'test_identity': 'synthetic@example.invalid',
    'tests': checks,
    'passed': all(item['passed'] for item in checks),
    'synthetic_fixture': {'slug': slug, 'id': doc.get('id'), 'kept_for_restart_persistence': bool(doc.get('id'))},
}
evidence.parent.mkdir(parents=True, exist_ok=True)
evidence.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'passed': result['passed'], 'tests': len(checks), 'failed': [c for c in checks if not c['passed']], 'fixture_slug': slug}, ensure_ascii=False))
if not result['passed']:
    raise SystemExit(1)
