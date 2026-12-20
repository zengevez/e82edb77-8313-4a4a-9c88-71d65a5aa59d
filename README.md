# Aysel Qaybalıyeva — müəllim portfoliosu

Azərbaycan dilində statik portfolio və vizual idarəetmə paneli. HTML, CSS, JavaScript və JSON ilə hazırlanıb.

## Kompüterdə açmaq

Node.js quraşdırılıbsa, layihənin qovluğunda `npm start` əmrini işlədin.

- Sayt: http://127.0.0.1:4173
- İdarəetmə paneli: http://127.0.0.1:4173/admin.html
- Məzmun: `data/site.json`

## GitHub Pages-də yerləşdirmək

1. Layihənin fayllarını GitHub repozitoriyasının `main` branch-inə əlavə edin.
2. Repozitoriyanın Settings → Pages bölməsində Deploy from a branch, `main`, `/ (root)` seçin.
3. GitHub Pages ünvanında `admin.html` səhifəsini açın.
4. Səhifə və ya açılan menyu yaradın, məzmun blokları və şəkillər əlavə edin. Dəyişikliklər brauzerin qaralama yaddaşında avtomatik saxlanır.
5. Yayımla düyməsinə basın. Repozitoriya adını (`istifadəçi/repozitoriya`), branch-i və yalnız bu repozitoriyaya Contents: Read and write icazəsi verilmiş GitHub fine-grained personal access token daxil edin. GitHub Pages yeniləndikdən sonra dəyişikliklər görünəcək.

Giriş açarı brauzerdə daimi saxlanmır. İdarəetmə səhifəsi istifadəçi adı və şifrə ilə açılır. Giriş cari brauzer tabının sessiyasında saxlanılır. GitHub Pages statik hostinq olduğuna görə bu giriş brauzer səviyyəsindədir və texniki olaraq keçilə bilər. Server autentifikasiyası üçün ayrıca xidmət tələb olunur. GitHub yazma icazəsi olan şəxs yayımlaya bilər. Qaralamalar yalnız istifadəçinin öz brauzerində saxlanır. Məzmun vizual idarəetmə panelindən yayımlanır; texniki məlumat faylı `data/site.json` repozitoriyada saxlanılır.

Şəkil yükləndikdə kəsmə pəncərəsi açılır. Şəkli sürüşdürərək və böyüdərək onun görünəcək hissəsini seçin. Ana səhifənin dairəvi portreti və kart şəkilləri uyğun nisbətdə önizlənir. Əvvəlki şəkli yenidən kəsmək üçün Kəsimi dəyiş düyməsindən istifadə edin. Orijinal və kəsilmiş şəkil ölçüləndirilərək JSON-a əlavə olunur.

Kart blokunda hər kartın sayt görünüşü admin panelində göstərilir. Kartı redaktə et düyməsindən başlığı, mətni, şəkli, ikonu, dizaynı və bütün keçid yazılarını dəyişmək mümkündür. Kart bloklarında dərs materialları üçün PDF faylı və ya xarici resurs keçidi əlavə etmək mümkündür. Bütün məzmun eyni faylda olduğuna görə sərbəst şəkildə başqa kompüterə köçürülə bilər. Böyük foto və PDF kolleksiyaları üçün arxiv fayllarını ayrıca saxlamaq məsləhətdir.

## Mətn və bölmələrin dizaynı

Başlıqlar, giriş mətnləri, məzmun blokları və kartlar vizual mətn redaktorunda dəyişdirilə bilər. Mətnin bir hissəsini seçib qalınlıq, maililik, rəng, vurğu, şrift və ölçü tətbiq edin. Bütün mətnin dizaynı bölməsində dəqiq ölçü, rəng, fon, düzülüş və sətir aralığını tənzimləyin. Bölmənin dizaynı fon, çərçivə, boşluq, radius, en və kölgəni dəyişir. Formatlar JSON faylında saxlanılır.

Ümumi məlumat → Navbar loqosu bölməsindən adın yanında avtomatik ilk hərfi, xüsusi hərfləri, yüklənmiş loqonu və ya loqosuz görünüşü seçmək mümkündür. Səhifənin şəkli admin paneldə əlavə ediləndə göstərilir və silinəndə həmin səhifədən çıxarılır.

## Footer, təcrübə və yazılar

Alt hissə (footer) bölməsindən loqo, ad, mətn, avtomatik və ya seçilmiş səhifə keçidləri, əlaqə məlumatları, CV keçidi, müəllif hüququ və rənglər redaktə olunur. Admin panelinə `admin.html` ünvanından istifadəçi adı və şifrə ilə daxil olunur.

Ana səhifənin Şəklin ətrafındakı yazılar bölməsi nömrələri, mətnləri, dizaynı və sıralanmanı idarə edir. Təcrübə bölməsində tarixlər, müəssisələr, vəzifələr, loqolar, fəaliyyət təsvirləri və bacarıq etiketləri vardır. Tam CV bölməsində PDF faylı və ya xarici keçid seçilir.

Yazılar bölmələri ortaq məqalə kolleksiyasından istifadə edir. Yeni yazı əlavə ediləndə onun ayrıca səhifəsi və Ətraflı oxu keçidi avtomatik yaranır. Başlıq, kateqoriya, qısa təsvir, tam məqalə, şəkil, ikon və keçid yazıları admin paneldə dəyişdirilir. Ana səhifədə seçilmiş sayda yazı, Yazılar səhifəsində bütün yazılar göstərilir. Önizləmədə daxili səhifə və ya yazı açıldıqda sol menyu və redaktə bölməsi həmin məzmuna keçir. Əvvəlki JSON qaralamaları avtomatik yeni məzmun formatına uyğunlaşdırılır; mövcud şəxsi mətn və şəkillər qorunur.

## Fotoqalereya

Fotoqalereya səhifəsində bir və ya bir neçə şəkli birlikdə yükləyin. Tək şəkil üçün kəsmə pəncərəsi açılır, toplu yüklənən şəkillər isə sonradan ayrı-ayrılıqda kəsilə bilər. Kiçik önizləmələri sürükləyərək və ya oxlarla sıralayın, şəkli seçərək başlığını və təsvirini dəyişdirin. Qalereya görünüşü bölməsində foto şəbəkəsi, kvadrat və təbii ölçülü mozaika, sütun sayı və təsvirlərin görünməsi idarə edilir. Qalereya üçün optimallaşdırılmış kiçik foto versiyaları və daha yüksək ölçülü görüntülər JSON-da saxlanılır.

Saytda şəkli kliklədikdə tam ekran görüntüləyici açılır. Böyütmək və kiçiltmək üçün +/− düymələrindən, siçan çarxından və ya iki barmaq jestindən istifadə edin. Böyüdülmüş şəkli sürüşdürmək, oxlarla növbəti və əvvəlki şəkilə keçmək mümkündür.

## Əlaqə forması

Admin paneldə Əlaqə səhifəsini seçin. Formanın e-poçt ünvanını, məktubun mövzusunu, göndəriş düyməsini və sahələrin adlarını, növlərini, sırasını, ölçüsünü və məcburiliyini dəyişdirin. Başqa səhifəyə də əlaqə forması əlavə etmək mümkündür.

FormSubmit vasitəsilə göndərişlər birbaşa seçilmiş e-poçt ünvanına çatdırılır. Saytı yayımladıqdan sonra ilk test müraciətini göndərin və həmin ünvana gələn FormSubmit təsdiq məktubundakı keçidi təsdiqləyin. Ünvan dəyişəndə yeni ünvan üçün bu addımı təkrarlayın. Admin paneldəki önizləmə real mesaj göndərmir.

Başlanğıc məlumatlar nümunədir. Müəllimin real ixtisası, təcrübəsi, portreti və əlaqə məlumatlarını paneldən əlavə edin. `assets/classroom.jpg` süni intellektlə yaradılmış sinif otağı şəklidir.
