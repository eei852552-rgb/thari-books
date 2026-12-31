#!/usr/bin/env python3
"""Create a private-storage + public-schema backup for THARI BOOKS Free Plan."""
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
subprocess.run(["pg_dump",DB,"--format=custom","--no-owner","--no-acl","--schema=public","--file",str(dump)],check=True)
manifest={"project_ref":os.environ.get("SUPABASE_PROJECT_REF","ufnwvjmzxaiaotdtrimn"),"created_at":stamp,"database_backup":"public-schema.dump","storage_bucket":BUCKET,"storage_objects":files,"storage_bytes":total,"scope":"public schema + private bucket objects; excludes Supabase-managed auth/storage schemas and secrets"}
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
