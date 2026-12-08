"""Configure the Marketingku feature preview through the Vercel REST API."""
import argparse
import getpass
import json
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

PROJECT = "marketingkuv1"
TEAM = "marketing-josjis"
BRANCH = "feature/studio-produksi-preview"
GROUPS = {
    "zernio": ["ZERNIO_API_KEY", "ZERNIO_PROFILE_ID"],
    "login": ["STUDIO_VANZA_PASSWORD", "STUDIO_REVA_PASSWORD"],
    "redis": ["KV_REST_API_URL", "KV_REST_API_TOKEN"],
    "s3": ["VIDEO_S3_BUCKET", "VIDEO_S3_REGION", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"],
    "gemini": ["GEMINI_API_KEY", "GEMINI_MODEL", "VIDEO_ANALYSIS_ENABLED"],
    "shotstack": ["SHOTSTACK_API_KEY", "SHOTSTACK_ENV", "VIDEO_RENDER_ENABLED"],
}
SECRETS = {"ZERNIO_API_KEY", "STUDIO_VANZA_PASSWORD", "STUDIO_REVA_PASSWORD", "KV_REST_API_TOKEN",
           "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "GEMINI_API_KEY", "SHOTSTACK_API_KEY"}


def api(token, path, body=None):
    req = Request("https://api.vercel.com" + path + "?" + urlencode({"slug": TEAM}),
                  data=None if body is None else json.dumps(body).encode(),
                  headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    try:
        with urlopen(req, timeout=30) as response:
            return json.load(response)
    except HTTPError as exc:
        raise SystemExit(f"Vercel mengembalikan HTTP {exc.code}. Periksa akses tim dan proyek.") from None
    except URLError:
        raise SystemExit("Koneksi ke Vercel gagal. Periksa jaringan sebelum mencoba lagi.") from None


def existing(rows, key):
    matches = [v for v in rows if v.get("key") == key and "preview" in v.get("target", [])
               and v.get("gitBranch") in (None, "", BRANCH)]
    if any(v.get("gitBranch") == BRANCH for v in matches):
        return "khusus branch"
    return "Preview umum" if matches else "kosong"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", nargs="+", choices=GROUPS, help="Grup untuk diisi khusus branch preview")
    parser.add_argument("--deploy", action="store_true", help="Buat deployment preview dari branch fitur")
    args = parser.parse_args()
    if not sys.stdin.isatty():
        parser.error("Buka terminal interaktif agar input rahasia tersembunyi.")
    token = getpass.getpass("Token Vercel tim marketing-josjis (input tersembunyi): ").strip()
    project = api(token, "/v9/projects/" + PROJECT)
    link = project.get("link") or {}
    if (project.get("name") != PROJECT or link.get("type") != "github"
            or str(link.get("org", "")).lower() != "vaanzieeyy" or link.get("repo") != "van-projects"
            or not link.get("repoId") or BRANCH == link.get("productionBranch")):
        sys.exit("Nama proyek, repository, atau branch berbeda. Periksa Git Integration di Vercel.")
    path = "/v10/projects/" + project["id"] + "/env"
    rows = api(token, "/v9/projects/" + project["id"] + "/env").get("envs", [])
    for group, keys in GROUPS.items():
        print(group + " — " + ", ".join(key + " (" + existing(rows, key) + ")" for key in keys))
    for group in dict.fromkeys(args.apply or []):
        for key in GROUPS[group]:
            if existing(rows, key) == "khusus branch":
                continue
            if key.endswith("_ENABLED"):
                if input("Aktifkan " + group + " dengan kuota akun perusahaan? Ketik YA: ") != "YA":
                    continue
                value = "true"
            elif key == "SHOTSTACK_ENV":
                value = "stage"
            else:
                prompt = key + " untuk preview (Enter untuk lewati): "
                value = (getpass.getpass(prompt) if key in SECRETS else input(prompt)).strip()
                if not value:
                    continue
            if key.endswith("_PASSWORD") and not 16 <= len(value) <= 512:
                sys.exit("Password preview harus 16–512 karakter.")
            api(token, path, {"key": key, "value": value, "type": "sensitive" if key in SECRETS else "plain",
                              "target": ["preview"], "gitBranch": BRANCH})
            print(key + " tersimpan khusus branch.")
    if args.deploy:
        deploy = api(token, "/v13/deployments", {"name": PROJECT, "project": project["id"],
                     "gitSource": {"type": "github", "repoId": link["repoId"], "ref": BRANCH}})
        print("Deployment dibuat: https://" + deploy["url"])


if __name__ == "__main__":
    main()
