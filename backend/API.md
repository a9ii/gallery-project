# عقد API

نقطة الدخول api.php. الطلبات GET وHEAD وOPTIONS فقط. استخدم URLSearchParams مع العنوان العام. يسمح الخادم بأصول محددة، ويعيد Vary: Origin. يرفض الأصل غير المدرج، ويقبل الطلب بلا Origin بما أن الموارد عامة. يعيد OPTIONS الرمز 204. قد تتطلب قواعد الخادم إدراج أصل API نفسه عند استخدام واجهة على النطاق ذاته.

| action | المعاملات | النتيجة |
|---|---|---|
| health | لا شيء | data.status يساوي ok عند توفر متطلبات التشغيل الأساسية |
| albums | معاملات القائمة | الألبومات وغلاف كل منها |
| album | id | بيانات ألبوم واحد |
| images | album ومعاملات القائمة | بيانات الصور |
| image-info | album وid ومرشحات البحث والترتيب | صورة وموضعها صفرّي البداية في meta.index، مع total وprev وnext، ويلتف التنقل عند الطرفين |
| thumb | album وid وw | WebP أو PNG بلا تكبير، والعرض الافتراضي 520 |
| image | album وid | الأصل inline، بما فيه GIF المتحرك |
| download | album وid | الأصل attachment مع filename* بترميز UTF-8 |

تأتي المعرّفات من حقول id في الاستجابة. هي Base64URL دون حشو للاسم كما في نظام الملفات، وليست أسرارًا. يحدد album نطاق معرّف الصورة. تُرفض الأسماء المخفية وعناصر المسار والروابط الرمزية. يفحص الخادم ترويسة الصورة والأبعاد ويطابق النوع بالامتداد. قد لا يُكتشف تلف البيانات الداخلية حتى محاولة فك الترميز.

## أمثلة

    GET /api.php?action=albums&page=1&limit=24&sort=time&order=desc
    GET /api.php?action=images&album=VHJpcA&search=IMG&sort=name&order=asc
    GET /api.php?action=thumb&album=VHJpcA&id=YS5qcGc&w=640

يمثّل المثالان الأخيران ألبوم Trip وملف a.jpg. استخدم روابط الاستجابة للوسائط كي تحمل النسخة الصحيحة. عرض المصغّرات محصور في 160 و320 و520 و640 و960 و1280 و1600 و2000. قيمة v اختيارية من 20 رقمًا سداسيًا عشريًا. لا يُرسل immutable إلا عند تطابق النسخة. يعتمد ETag على الملف والنسخة، وتُقبل If-None-Match وIf-Modified-Since.

يبدأ page من 1، وlimit حتى 120. الافتراضي 24 للألبومات و48 للصور. يبحث search داخل الاسم دون تمييز الحالة باستخدام mb_stripos. الترتيب time لوقت التعديل أو name للترتيب الطبيعي أو fileSize للصور فقط. الاتجاه asc أو desc. عند التعادل يحسم الاسم الأصلي الترتيب. الفرز يتم قبل التقطيع على الخادم ولا يعتمد على لغة جهاز الزائر. عند اختيار اسم يتضمن علامات تشكيل يجب أن تتطابق العلامات المحفوظة.

    {"success":true,"data":[],"meta":{"page":1,"limit":24,"total":0,"totalPages":0,"hasMore":false},"error":null}
    {"success":false,"data":null,"meta":null,"error":{"code":"PHOTO_MISSING"}}

يتضمن الألبوم id وname وimageCount وmodifiedAt وtime وcover. تتضمن الصورة id وalbumId وname وwidth وheight وaspectRatio وfileSize بالبايت وmimeType وmodifiedAt وversion وthumbnailUrl وpreviewUrl وoriginalUrl وdownloadUrl. التواريخ UTC. يصف src/api.ts مخططات التحقق.

أخطاء الطلب 400، والأصل 403، والمورد 404، والطريقة 405، والحجم أو الذاكرة 413، والنوع أو الترميز 415، والمعدل 429، والخطأ الداخلي 500، والتثبيت أو الكاش 503. راجع error.code وRetry-After عند وجودها. المعدلات الافتراضية لكل عنوان في الدقيقة 240 للبيانات و2400 للوسائط و480 لتوليد المصغرات الجديدة. الصفر يعطّل الحد المعني. لا يُقرأ X-Forwarded-For.
