#!/usr/bin/env python3
"""Restore an encrypted THARI BOOKS Free Plan backup to a NEW EMPTY Supabase project only."""
import hashlib, json, os, pathlib, subprocess, tarfile, tempfile, urllib.parse, urllib.request, mimetypes, sys
CONFIRM="RESTORE_TO_NEW_EMPTY_PROJECT"
if os.environ.get("RESTORE_CONFIRM") != CONFIRM:
    raise SystemExit("Refusing restore. Set RESTORE_CONFIRM=RESTORE_TO_NEW_EMPTY_PROJECT only after verifying this is a separate empty project.")
DB=os.environ["RESTORE_DATABASE_URL"]
URL=os.environ["RESTORE_SUPABASE_URL"].rstrip("/")
KEY=os.environ["RESTORE_SERVICE_ROLE_KEY"]
PASSPHRASE=os.environ["BACKUP_PASSPHRASE"]
archive=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else "")
if not archive.is_file(): raise SystemExit("Usage: python free-plan-restore.py <backup.tar.gz.enc>")
checksum_file=pathlib.Path(str(archive)+".sha256")
if not checksum_file.is_file(): raise SystemExit("Missing checksum sidecar (.sha256). Refusing to restore.")
expected=checksum_file.read_text().strip().split()[0].lower()
actual=hashlib.sha256(archive.read_bytes()).hexdigest()
if len(expected)!=64 or expected!=actual: raise SystemExit("Backup SHA-256 verification failed. Refusing to restore.")
print("Backup SHA-256 verified.")
work=pathlib.Path(tempfile.mkdtemp(prefix="thari-restore-"))
plain=work/"backup.tar.gz"
subprocess.run(["openssl","enc","-d","-aes-256-cbc","-pbkdf2","-iter","600000","-in",str(archive),"-out",str(plain),"-pass","env:BACKUP_PASSPHRASE"],check=True,env={**os.environ,"BACKUP_PASSPHRASE":PASSPHRASE})
root=work/"unpacked"; root.mkdir()
with tarfile.open(plain,"r:gz") as tar:
    base=root.resolve()
    members=tar.getmembers()
    for member in members:
        dest=(root/member.name).resolve()
        if base not in dest.parents and dest != base: raise SystemExit("Unsafe path in archive")
        if member.issym() or member.islnk() or not (member.isfile() or member.isdir()):
            raise SystemExit("Unsupported link or special file in archive")
    tar.extractall(root, members=members)
manifest=json.loads((root/"manifest.json").read_text())
print("Backup manifest:",json.dumps(manifest,indent=2))
def api(path,method="GET",body=None,content_type="application/json"):
    data=None if body is None else (body if isinstance(body,bytes) else json.dumps(body).encode())
    req=urllib.request.Request(URL+path,data=data,method=method,headers={"apikey":KEY,"Authorization":"Bearer "+KEY,"Content-Type":content_type})
    try:
        with urllib.request.urlopen(req,timeout=120) as res: return res.status,res.read()
    except urllib.error.HTTPError as e: return e.code,e.read()
# Fail closed unless the target public schema is empty.
count=int(subprocess.check_output(["psql",DB,"-v","ON_ERROR_STOP=1","-Atc","select count(*) from pg_tables where schemaname='public'"],text=True).strip() or "0")
if count: raise SystemExit(f"Target has {count} public tables. Refusing to overwrite; use a new empty project.")
subprocess.run(["pg_restore","--no-owner","--no-acl","--clean","--if-exists","--dbname="+DB,str(root/"public-schema.dump")],check=True)
bucket="thari-books-private"
allowed_mime_types=[
    "application/pdf",
    "application/epub+zip",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/zip",
    "application/vnd.rar",
    "audio/mpeg",
    "audio/mp4",
    "audio/wav",
    "video/mp4",
    "text/plain",
    "image/jpeg",
    "image/png",
    "image/webp",
]
status,body=api("/storage/v1/bucket/"+bucket)
bucket_config={"public":False,"file_size_limit":52428800,"allowed_mime_types":allowed_mime_types}
if status==404:
    status,body=api("/storage/v1/bucket","POST",{"id":bucket,"name":bucket,**bucket_config})
elif status==200:
    status,body=api("/storage/v1/bucket/"+bucket,"PUT",{"id":bucket,"name":bucket,**bucket_config})
if status not in (200,201): raise SystemExit("Could not ensure private marketplace-compatible bucket exists: HTTP "+str(status))
# Refuse to mix a restore with existing objects.
status,body=api("/storage/v1/object/list/"+bucket,"POST",{"prefix":"","limit":1,"offset":0})
if status!=200: raise SystemExit("Could not inspect target bucket: "+str(status))
if json.loads(body): raise SystemExit("Target bucket is not empty. Refusing to mix restored files with existing objects.")
storage=root/"storage"
mime_by_suffix={
    ".pdf":"application/pdf",
    ".epub":"application/epub+zip",
    ".docx":"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".pptx":"application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".zip":"application/zip",
    ".rar":"application/vnd.rar",
    ".mp3":"audio/mpeg",
    ".m4a":"audio/mp4",
    ".wav":"audio/wav",
    ".mp4":"video/mp4",
    ".txt":"text/plain",
    ".jpg":"image/jpeg",
    ".jpeg":"image/jpeg",
    ".png":"image/png",
    ".webp":"image/webp",
}
for file in storage.rglob("*"):
    if not file.is_file(): continue
    rel=file.relative_to(storage).as_posix()
    encoded=urllib.parse.quote(rel,safe="/")
    mime=mime_by_suffix.get(file.suffix.lower()) or mimetypes.guess_type(rel)[0] or "application/octet-stream"
    status,body=api("/storage/v1/object/"+bucket+"/"+encoded,"POST",file.read_bytes(),mime)
    if status not in (200,201): raise SystemExit(f"Upload failed for {rel}: HTTP {status}")
    print("Restored Storage object:",rel)
print("Restore export applied to the separate target. Do not enable Sales; complete manual recovery checks first.")
