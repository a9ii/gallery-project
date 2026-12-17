# تصميم المعرض

يعتمد التكوين على غلاف أفقي وصور من المجلدات الفعلية. يستعرض شريط الغلاف أحدث خمسة ألبومات ويبدأ بالأحدث. يختفي عند البحث وتغيير الصفحة. يظهر المجموع بجوار العنوان وتبقى بيانات البطاقة خارج الصورة. في الهاتف يتحوّل البحث إلى حقل بعرض الرأس وتنتقل الخيارات الثانوية في الألبوم إلى لوحة سفلية.

## عناصر الواجهة

- الألوان والمسافات في frontend/src/style.css. الخلفية الداكنة #09090B، والعناوين #FAFAFA، والتحديد #D6BE96. المظهر الفاتح #F8F8F7 مع #18181B و#80643B. خطا IBM Plex Sans Arabic وInter مخزنان محليًا عبر Fontsource. انظر ملفات الترخيص في public.
- [Space UI Blur Reveal Text](https://www.spaceui.one/components/blur-reveal-text) استُخدم بنسخة معدّلة في BlurRevealText.tsx، بحركة للكلمات تُبقي الحروف العربية متصلة. [الرخصة](https://www.spaceui.one/license). المراجع التالية لإلهام التفاعل، وتنفيذها محلي مستقل.
- [Adaptive Density Grid](https://www.spaceui.one/components/adaptive-density-grid) لتبديل الكثافة. تحسب arrange مواضع كل صفحة باستخدام نسب الصور، وتحتفظ عناصر Motion بمفاتيحها. [Showcase Gallery](https://www.spaceui.one/blocks/showcase-gallery) للغلاف. [Glass Button](https://www.spaceui.one/components/glass-button) لإضاءة الحواف والشفافية فوق الصورة. [Filters](https://www.spaceui.one/components/filters) للخيارات النشطة. روجع [Morph Icon](https://www.spaceui.one/components/morph-icon) وتُبدّل أيقونات Lucide مباشرة للتشغيل وملء الشاشة.
- [shadcn/ui Button](https://ui.shadcn.com/docs/components/radix/button) من سجل new-york-v4، مع دمج محلي لفئات Tailwind. استخدم المشروع Radix مباشرةً للنوافذ واللوحة السفلية وتلميحات الأدوات والقوائم المنبثقة، وSonner للإشعارات. البحث والحالات والشبكة مكونات خاصة. لا يتطلب المشروع رخصة مدفوعة.
- ينسق Viewer.tsx نافذة Radix مع react-zoom-pan-pinch وتوجيه React Router. تُحمّل معاينتان مجاورتان فقط. يظهر الأصل عند التقريب وفي GIF المتحرك. تتبع المشاركة الرابط العام النظيف للصورة وتُفتح خارج سياق البحث.
- المراجع التقنية تشمل [Pages](https://developers.cloudflare.com/pages/configuration/build-configuration/) و[مسارات SPA](https://developers.cloudflare.com/pages/configuration/serving-pages/) و[Vite](https://vite.dev/guide/env-and-mode) و[CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS).
