#!/usr/bin/env python3
"""Create a private-storage + public-schema backup for THARI BOOKS Free Plan."""
# Restore drills require both public and private application schemas.
import hashlib, json, os, pathlib, subprocess, tempfile, tarfile, urllib.parse, urllib.request
from datetime import datetime, timezone
URL=os.environ["SUPABASE_URL"].rstrip("/")
KEY=os.environ["SUPABASE_SERVICE_ROLE_KEY"]
DB=os.environ["SUPABASE_DATABASE_URL"]
BUCKET="thari-books-private"
OUT=pathlib.Path("backup-out"); OUT.mkdir(exist_ok=True)
stamp=datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
work=pathlib.Path(tempfile.mkdtemp(prefix="thari-backup-"))
storage=work/"storage"; storage.mkdir()
def request(path, method="GET", body=None, content_type="application/json"):
    data=None if body is None else (body if isinstance(body,bytes) else json.dumps(body).encode())
    req=urllib.request.Request(URL+path,data=data,method=method,headers={"apikey":KEY,"Authorization":"Bearer "+KEY,"Content-Type":content_type})
    with urllib.request.urlopen(req,timeout=120) as response: return response.read()
def list_prefix(prefix):
    offset=0
    while True:
        payload={"prefix":prefix,"limit":1000,"offset":offset,"sortBy":{"column":"name","order":"asc"}}
        rows=json.loads(request(f"/storage/v1/object/list/{BUCKET}","POST",payload))
        if not rows: break
        for row in rows: yield row
        if len(rows)<1000: break
        offset+=len(rows)
def walk(prefix=""):
    for row in list_prefix(prefix):
        name=row.get("name","")
        if not name: continue
        full=f"{prefix}/{name}" if prefix else name
        if row.get("id") is None: yield from walk(full)
        else: yield full
files=0; total=0
for object_path in walk():
    encoded=urllib.parse.quote(object_path,safe="/")
    data=request(f"/storage/v1/object/authenticated/{BUCKET}/{encoded}")
    target=storage/object_path
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_bytes(data); files+=1; total+=len(data)
    print(f"Saved storage object: {object_path} ({len(data)} bytes)")
dump=work/"public-schema.dump"
# Parse the PostgreSQL URI and pass the decoded password via PGPASSWORD.
# This safely handles reserved characters (including a literal percent sign)
# and prevents the database password from appearing in pg_dump's argv/errors.
# Parse the known Supabase session-pooler endpoint from the right-hand
# host delimiter. This remains correct even when the password contains
# unescaped @, #, ?, / or percent characters.
prefix, marker, tail = DB.partition("@aws-1-ap-southeast-1.pooler.supabase.com:5432/")
if not marker or not prefix.startswith("postgresql://"):
    raise ValueError("SUPABASE_DATABASE_URL must use the configured Supabase session pooler")
credentials = prefix[len("postgresql://"):]
username, separator, raw_password = credentials.partition(":")
if not separator or username != "postgres.ufnwvjmzxaiaotdtrimn":
    raise ValueError("SUPABASE_DATABASE_URL has an unexpected database username")
db_path, query_sep, query = tail.partition("?")
db_name = db_path
if db_name != "postgres":
    raise ValueError("SUPABASE_DATABASE_URL has an unexpected database name")
db_password = urllib.parse.unquote(raw_password)
pg_env=os.environ.copy()
pg_env["PGPASSWORD"]=db_password
sslmode=urllib.parse.parse_qs(query).get("sslmode",["require"])[0]
pg_env["PGSSLMODE"]=sslmode
pg_cmd=["pg_dump","--host","aws-1-ap-southeast-1.pooler.supabase.com","--port","5432",
        "--username",username,"--dbname",db_name,
        "--format=custom","--no-owner","--no-acl","--schema=public","--schema=private",
        "--file",str(dump),"--no-password"]
subprocess.run(pg_cmd,env=pg_env,check=True)
manifest={"project_ref":os.environ.get("SUPABASE_PROJECT_REF","ufnwvjmzxaiaotdtrimn"),"created_at":stamp,"database_backup":"public-schema.dump","storage_bucket":BUCKET,"storage_objects":files,"storage_bytes":total,"scope":"public + private application schemas and private bucket objects; excludes Supabase-managed auth/storage schemas and secrets"}
(work/"manifest.json").write_text(json.dumps(manifest,indent=2))
plain=OUT/f"thari-books-{stamp}.tar.gz"
with tarfile.open(plain,"w:gz") as tar:
    tar.add(dump,arcname="public-schema.dump")
    tar.add(storage,arcname="storage")
    tar.add(work/"manifest.json",arcname="manifest.json")
encrypted=pathlib.Path(str(plain)+".enc")
subprocess.run(["openssl","enc","-aes-256-cbc","-salt","-pbkdf2","-iter","600000","-in",str(plain),"-out",str(encrypted),"-pass","env:BACKUP_PASSPHRASE"],check=True)
plain.unlink()
digest=hashlib.sha256(encrypted.read_bytes()).hexdigest()
pathlib.Path(str(encrypted)+".sha256").write_text(f"{digest}  {encrypted.name}\n")
print(json.dumps({**manifest,"encrypted_archive":str(encrypted),"encrypted_bytes":encrypted.stat().st_size,"sha256":digest},indent=2))

# Trigger a fresh encrypted backup and the isolated Storage API restore verification.
