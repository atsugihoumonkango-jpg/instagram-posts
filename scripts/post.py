#!/usr/bin/env python3
"""Instagram にフィード投稿とストーリーズを1日分投稿する。

使い方:
  python3 scripts/post.py 1            # day01 を投稿（フィード → ストーリーズ）
  python3 scripts/post.py 1 --dry-run  # 送信せずに内容だけ確認
  python3 scripts/post.py --refresh-token  # 長期トークンを延長（60日ごと）
  python3 scripts/post.py --whoami     # トークンとアカウントの確認
  python3 scripts/post.py --next       # 次に投稿する日（posted.json から）

トークン:
  クラウド環境「instagram-posts」に graph.facebook.com 用として保存済み（プロキシが自動で付ける）。
  手元で動かす場合だけ IG_ACCESS_TOKEN に設定する。
任意の環境変数:
  IG_USER_ID      投稿先のInstagram ID（初期値は @atsugihoumon）
  IMAGE_BASE_URL  画像の公開URL（初期値は GitHub Pages の output/）
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

# Unified login で発行した Facebook 形式（EAA…）のトークンなので graph.facebook.com を使う
API = "https://graph.facebook.com/" + os.environ.get("IG_API_VERSION", "v22.0")
IG_USER_ID = os.environ.get("IG_USER_ID", "17841465639974309")  # @atsugihoumon
ROOT = Path(__file__).resolve().parent.parent


def call(method, path, **params):
    # トークンは環境変数か、クラウド環境のプロキシが付けるヘッダーのどちらかで渡す
    if os.environ.get("IG_ACCESS_TOKEN"):
        params["access_token"] = os.environ["IG_ACCESS_TOKEN"]
    data = urllib.parse.urlencode(params).encode()
    url = f"{API}/{path}"
    if method == "GET":
        req = urllib.request.Request(f"{url}?{data.decode()}")
    else:
        req = urllib.request.Request(url, data=data, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"APIエラー ({e.code}) {path}: {e.read().decode()}")


def wait_ready(container_id):
    for _ in range(30):
        s = call("GET", container_id, fields="status_code")
        if s.get("status_code") == "FINISHED":
            return
        if s.get("status_code") == "ERROR":
            sys.exit(f"画像の処理に失敗しました: {s}")
        time.sleep(5)
    sys.exit("画像の処理がタイムアウトしました")


def publish(user_id, **params):
    c = call("POST", f"{user_id}/media", **params)
    wait_ready(c["id"])
    return call("POST", f"{user_id}/media_publish", creation_id=c["id"])["id"]


def main():
    args = sys.argv[1:]
    if "--whoami" in args:
        print(call("GET", IG_USER_ID, fields="id,username,name,media_count"))
        print(call("GET", f"{IG_USER_ID}/content_publishing_limit", fields="quota_usage,config"))
        return
    if "--refresh-token" in args:
        q = urllib.parse.urlencode({"grant_type": "ig_refresh_token",
                                    "access_token": os.environ["IG_ACCESS_TOKEN"]})
        with urllib.request.urlopen(f"https://graph.instagram.com/refresh_access_token?{q}") as r:
            res = json.load(r)
        print(f"延長しました。有効期限: 約{res['expires_in'] // 86400}日")
        return

    if "--next" in args:
        n = next_day()
        ready = (ROOT / "output" / f"day{n:02d}" / "caption.txt").exists()
        print(f"次に投稿する日: day{n:02d}（{'作成済み' if ready else '未作成'}）")
        return

    day = int(args[0])
    dry = "--dry-run" in args
    name = f"day{day:02d}"
    caption = (ROOT / "output" / name / "caption.txt").read_text()
    base = os.environ.get("IMAGE_BASE_URL", "https://atsugihoumonkango-jpg.github.io/instagram-posts/output").rstrip("/")
    feed_url, story_url = f"{base}/{name}/feed.png", f"{base}/{name}/story.png"

    print(f"[{name}] フィード画像: {feed_url}\n[{name}] ストーリーズ画像: {story_url}")
    print("---- キャプション ----\n" + caption + "----------------------")
    if dry:
        print("（dry-run のため投稿していません）")
        return

    uid = IG_USER_ID
    feed_id = publish(uid, image_url=feed_url, caption=caption)
    print("フィード投稿 ID:", feed_id)
    story_id = publish(uid, image_url=story_url, media_type="STORIES")
    print("ストーリーズ ID:", story_id)
    link = call("GET", feed_id, fields="permalink").get("permalink", "")
    print("URL:", link)
    record(day, feed_id, story_id, link)


def record(day, feed_id, story_id, link):
    """投稿済みの記録（posted.json）。次に投稿する日を決めるのに使う。"""
    log_path = ROOT / "posted.json"
    log = json.loads(log_path.read_text()) if log_path.exists() else []
    log.append({"day": day, "posted_at": time.strftime("%Y-%m-%d %H:%M:%S%z"),
                "feed_id": feed_id, "story_id": story_id, "permalink": link})
    log_path.write_text(json.dumps(log, ensure_ascii=False, indent=2) + "\n")


def next_day():
    log_path = ROOT / "posted.json"
    log = json.loads(log_path.read_text()) if log_path.exists() else []
    return max((e["day"] for e in log), default=0) + 1


if __name__ == "__main__":
    main()
