Lnmx Webhook Sender / مرسل الويب هوك
======================================
Needs Node.js 18+ (https://nodejs.org). No packages to install — no "npm install" needed.
يحتاج Node.js 18 أو أحدث. ما يحتاج تثبيت أي حزم.

Run / التشغيل
  Windows : double-click start.bat   (or: node index.js)
  Mac/Linux: ./start.sh              (or: node index.js)

How to get a webhook URL / كيف تجيب رابط الويب هوك
  Discord > Channel settings > Integrations > Webhooks > New Webhook > Copy Webhook URL
  ديسكورد > إعدادات الروم > التكاملات > الويب هوكس > ويب هوك جديد > نسخ الرابط

What it does / شو يسوي
  1) Send text  2) Send an embed (title, color, fields, images...)  3) Send a JSON file
  4) Edit a sent message  5) Delete a sent message  6) Save / test / remove webhooks
  Rate limits are handled automatically (it waits and retries). / يتعامل مع الـ rate limit تلقائياً.

Quick send without the menu / إرسال سريع
  node index.js --text "Hello" --hook main
  node index.js --file payload.json
  Name and avatar are remembered per webhook (type - to clear). / الاسم والصورة يتحفظون (اكتب - للمسح).

JSON file example / مثال ملف JSON
  {"content": "Hello", "username": "My Bot", "embeds": [{"title": "Title", "description": "Text", "color": 5814783}]}

Security / الأمان
  webhooks.json holds your webhook secrets. NEVER share or upload it.
  ملف webhooks.json فيه أسرار الويب هوك. لا تشاركه ولا ترفعه أبداً.
  Only requests to discord.com are sent. / الطلبات تروح لـ discord.com فقط.
