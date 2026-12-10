export interface AzkarItem {
    id: string;
    arabic: string;
    transliteration: string;
    english: string;
    urdu: string;
    repeat: number;
    reference: string;
}

export interface CategoryInfo {
    title: string;
    titleUr: string;
    subtitle: string;
    subtitleUr: string;
    icon: string;
    items: AzkarItem[];
}

export const azkarCollections: Record<string, CategoryInfo> = {
    morning: {
        title: "Morning Adhkar",
        titleUr: "صبح کے اذکار",
        subtitle: "Between Fajr and sunrise for daily protection & barakah",
        subtitleUr: "فجر سے طلوع آفتاب کے درمیان برکت اور حفاظت کے مسنون اذکار",
        icon: "sunny-outline",
        items: [
            {
                id: "m_kursi",
                arabic: "ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ لَّهُۥ مَا فِى ٱلسَّمَٰوَٰتِ وَمَا فِى ٱلْأَرْضِ مَن ذَا ٱلَّذِى يَشْفَعُ عِندَهُۥٓ إِلَّا بِإِذْنِهِۦ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَىْءٍ مِّنْ عِلْمِهِۦٓ إِلَّا بِمَا شَآءَ وَسِعَ كُرْسِيُّهُ ٱلسَّمَٰوَٰتِ وَٱلْأَرْضَ وَلَا يَـُٔودُهُۥ حِفْظُهُمَا وَهُوَ ٱلْعَلِىُّ ٱلْعَظِيمُ",
                transliteration: "Allahu la ilaha illa Huwal-Hayyul-Qayyum. La ta'khudhuhu sinatun wa la nawm. Lahu ma fis-samawati wa ma fil-ard. Man dhal-ladhi yashfa'u 'indahu illa bi-idhnih. Ya'lamu ma bayna aydihim wa ma khalfahum, wa la yuhituna bi-shay'im-min 'ilmihi illa bima sha'a. Wasi'a kursiyyuhus-samawati wal-ard, wa la ya'uduhu hifzuhuma, wa Huwal-'Aliyyul-'Azeem.",
                english: "Allah! There is no deity except Him, the Ever-Living, the Sustainer of all existence. Neither drowsiness overtakes Him nor sleep. To Him belongs whatever is in the heavens and whatever is on the earth...",
                urdu: "اللہ، اس کے سوا کوئی معبود نہیں، وہ زندہ ہے سب کا تھامنے والا ہے۔ نہ اسے اونگھ آتی ہے نہ نیند۔ اسی کا ہے جو کچھ آسمانوں میں ہے اور جو زمین میں ہے۔ کون ہے جو اس کی اجازت کے بغیر اس کے حضور سفارش کر سکے؟ وہ جانتا ہے جو کچھ ان کے آگے ہے اور جو ان کے پیچھے ہے...",
                repeat: 1,
                reference: "Surah Al-Baqarah (2:255) | Protected from jinn until evening (Al-Hakim)"
            },
            {
                id: "m_muawwidhat",
                arabic: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\nقُلْ هُوَ ٱللَّهُ أَحَدٌ • ٱللَّهُ ٱلصَّمَدُ • لَمْ يَلِدْ وَلَمْ يُولَدْ • وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ\n\nبِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\nقُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ • مِن شَرِّ مَا خَلَقَ • وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ • وَمِن شَرِّ ٱلنَّفَّٰثَٰتِ فِى ٱلْعُقَدِ • وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ\n\nبِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\nقُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ • مَلِكِ ٱلنَّاسِ • إِلَٰهِ ٱلنَّاسِ • مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ • ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ • مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ",
                transliteration: "Surah Al-Ikhlas, Surah Al-Falaq, and Surah An-Nas (Recite each 3 times).",
                english: "Say: He is Allah, the One... Say: I seek refuge in the Lord of daybreak... Say: I seek refuge in the Lord of mankind...",
                urdu: "سورۃ الاخلاص، سورۃ الفلق اور سورۃ الناس تین تین مرتبہ تلاوت کریں۔ ہر قسم کے شر اور بلا سے حفاظت کیلئے کافی ہیں۔",
                repeat: 3,
                reference: "Sunan Abi Dawud & At-Tirmidhi (Suffices against everything)"
            },
            {
                id: "m_asbahna",
                arabic: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لاَ إِلَـهَ إِلاَّ اللهُ وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ",
                transliteration: "Asbahna wa-asbahal-mulku lillah, wal-hamdu lillah, la ilaha illallahu wahdahu la shareeka lah, lahul-mulku wa lahul-hamdu wa huwa 'ala kulli shay'in qadeer. Rabbi as'aluka khayra ma fi hadhal-yawmi wa khayra ma ba'dahu, wa a'udhu bika min sharri ma fi hadhal-yawmi wa sharri ma ba'dahu...",
                english: "We have reached the morning and at this very time all sovereignty belongs to Allah. All praise is due to Allah. None has the right to be worshipped except Allah alone...",
                urdu: "ہم نے صبح کی اور تمام بادشاہی اللہ کے لیے ہے، اور سب تعریفیں اللہ کے لیے ہیں۔ اللہ کے سوا کوئی معبود نہیں وہ اکیلا ہے، اس کا کوئی شریک نہیں...",
                repeat: 1,
                reference: "Sahih Muslim"
            },
            {
                id: "m_sayyidul_istighfar",
                arabic: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
                transliteration: "Allahumma anta Rabbi la ilaha illa Anta, khalaqtani wa ana 'abduka, wa ana 'ala 'ahdika wa wa'dika mastata'tu, a'udhu bika min sharri ma sana'tu, abu'u laka bini'matika 'alayya, wa abu'u bidhanbi faghfir li fa'innahu la yaghfirudh-dhunuba illa Ant.",
                english: "O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant, and I abide by Your covenant and promise as best I can. I seek refuge in You from the evil of what I have done...",
                urdu: "سید الاستغفار: اے اللہ! تو ہی میرا رب ہے، تیرے سوا کوئی معبود نہیں، تو نے ہی مجھے پیدا کیا اور میں تیرا ہی بندہ ہوں، اور میں اپنی طاقت کے مطابق تیرے عہد اور وعدے پر قائم ہوں۔ میں اپنے کیے کے شر سے تیری پناہ مانگتا ہوں...",
                repeat: 1,
                reference: "Sahih al-Bukhari (Sayyidul Istighfar: Chief of Forgiveness)"
            },
            {
                id: "m_bismillah_ladi",
                arabic: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
                transliteration: "Bismillahil-ladhi la yadurru ma'as-mihi shay'un fil-ardi wa la fis-sama'i wa Huwas-Sami'ul-'Aleem.",
                english: "In the Name of Allah, with Whose Name nothing can cause harm in the earth nor in the heavens, and He is the All-Hearing, the All-Knowing.",
                urdu: "اللہ کے نام سے جس کے نام کی برکت سے زمین اور آسمان کی کوئی چیز نقصان نہیں پہنچا سکتی، اور وہ خوب سننے والا اور جاننے والا ہے۔",
                repeat: 3,
                reference: "Sunan Abi Dawud & At-Tirmidhi (Nothing will harm whoever says it 3x)"
            },
            {
                id: "m_raditu",
                arabic: "رَضِيتُ بِاللَّهِ رَبَّاً، وَبِالْإِسْلَامِ دِينَاً، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيَّاً",
                transliteration: "Radeetu billahi Rabba, wa bil-Islami deena, wa bi-Muhammadin sallallahu 'alayhi wa sallama Nabiyya.",
                english: "I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad (peace and blessings be upon him) as my Prophet.",
                urdu: "میں اللہ کے رب ہونے پر، اسلام کے دین ہونے پر اور حضرت محمد ﷺ کے نبی ہونے پر راضی اور خوش ہوا۔",
                repeat: 3,
                reference: "Sunan Abi Dawud (Allah has promised to please whoever recites this)"
            },
            {
                id: "m_ya_hayyu",
                arabic: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ",
                transliteration: "Ya Hayyu Ya Qayyumu bi-rahmatika astagheeth, aslih li sha'ni kullahu, wa la takilni ila nafsi tarfata 'ayn.",
                english: "O Ever-Living, O Self-Sustaining, by Your mercy I seek assistance; rectify for me all of my affairs, and do not leave me to myself even for the blink of an eye.",
                urdu: "اے ہمیشہ زندہ رہنے والے! اے کائنات کے سنبھالنے والے! میں تیری رحمت کے وسیلے سے مدد مانگتا ہوں، میرے تمام احوال درست فرما دے اور پلک جھپکنے کی دیر بھی مجھے میرے نفس کے حوالے نہ کر۔",
                repeat: 1,
                reference: "Sunan an-Nasa'i & Al-Hakim (Sahih)"
            },
            {
                id: "m_subhanallah_wa_bihamdihi_100",
                arabic: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
                transliteration: "Subhan-Allahi wa bihamdihi.",
                english: "Glory be to Allah and His is the praise.",
                urdu: "اللہ پاک ہے اور اپنی تعریفوں کے ساتھ ہے۔ (۱۰۰ مرتبہ پڑھنے سے سمندر کی جھاگ کے برابر گناہ بھی معاف ہو جاتے ہیں)۔",
                repeat: 100,
                reference: "Sahih Muslim (Sins forgiven even if like the foam of the sea)"
            }
        ]
    },
    evening: {
        title: "Evening Adhkar",
        titleUr: "شام کے اذکار",
        subtitle: "Between Asr/Maghrib and night for serene evening protection",
        subtitleUr: "عصر تا مغرب اور رات کی حفاظت و سکون کے مسنون اذکار",
        icon: "moon-outline",
        items: [
            {
                id: "e_kursi",
                arabic: "ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ لَّهُۥ مَا فِى ٱلسَّمَٰوَٰتِ وَمَا فِى ٱلْأَرْضِ مَن ذَا ٱلَّذِى يَشْفَعُ عِندَهُۥٓ إِلَّا بِإِذْنِهِۦ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَىْءٍ مِّنْ عِلْمِهِۦٓ إِلَّا بِمَا شَآءَ وَسِعَ كُرْسِيُّهُ ٱلسَّمَٰوَٰتِ وَٱلْأَرْضَ وَلَا يَـُٔودُهُۥ حِفْظُهُمَا وَهُوَ ٱلْعَلِىُّ ٱلْعَظِيمُ",
                transliteration: "Ayat al-Kursi (Recite once in the evening).",
                english: "Allah! There is no deity except Him, the Ever-Living, the Sustainer of all existence...",
                urdu: "شام کی آیت الکرسی: صبح تک جنات، شیاطین اور ہر ناگہانی آفت سے اللہ کی حفاظت نصیب ہوتی ہے۔",
                repeat: 1,
                reference: "Al-Hakim (Protected from jinn until morning)"
            },
            {
                id: "e_muawwidhat",
                arabic: "سُورَةُ الإِخْلَاصِ • سُورَةُ الفَلَقِ • سُورَةُ النَّاسِ",
                transliteration: "Surah Al-Ikhlas, Surah Al-Falaq, and Surah An-Nas (Recite each 3 times).",
                english: "The 3 Quls recited 3 times in the evening.",
                urdu: "شام کے وقت تینوں قل (سورۃ الاخلاص، سورۃ الفلق اور سورۃ الناس) تین تین مرتبہ پڑھیں۔",
                repeat: 3,
                reference: "Sunan Abi Dawud & At-Tirmidhi"
            },
            {
                id: "e_amsayna",
                arabic: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ",
                transliteration: "Amsayna wa-amsal-mulku lillah, wal-hamdu lillah, la ilaha illallahu wahdahu la shareeka lah, lahul-mulku wa lahul-hamdu wa Huwa 'ala kulli shay'in qadeer. Rabbi as'aluka khayra ma fi hadhihil-laylati wa khayra ma ba'daha, wa a'udhu bika min sharri ma fi hadhihil-laylati wa sharri ma ba'daha. Rabbi a'udhu bika minal-kasali wa su'il-kibar. Rabbi a'udhu bika min 'adhabin fin-nari wa 'adhabin fil-qabr.",
                english: "We have reached the evening and at this very time all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone, without partner; to Him belongs all sovereignty and praise, and He is over all things omnipotent. My Lord, I ask You for the good of this night and the good of what follows it, and I seek refuge in You from the evil of this night and the evil of what follows it. My Lord, I seek refuge in You from laziness and senility. My Lord, I seek refuge in You from torment in the Fire and punishment in the grave.",
                urdu: "ہم نے شام کی اور تمام بادشاہی اللہ کی ہے اور سب تعریفیں اللہ کے لیے ہیں۔ اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کی بادشاہی اور اسی کی تعریف ہے اور وہ ہر چیز پر قادر ہے۔ اے میرے رب! میں تجھ سے اس رات کی بھلائی اور اس کے بعد کی بھلائی مانگتا ہوں، اور اس رات کے شر اور اس کے بعد کے شر سے تیری پناہ مانگتا ہوں۔ اے میرے رب! میں سستی اور برے بڑھاپے سے تیری پناہ مانگتا ہوں۔ اے میرے رب! میں آگ کے عذاب اور قبر کے عذاب سے تیری پناہ مانگتا ہوں۔",
                repeat: 1,
                reference: "Sahih Muslim"
            },
            {
                id: "e_sayyidul_istighfar",
                arabic: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
                transliteration: "Allahumma Anta Rabbi la ilaha illa Anta, khalaqtani wa ana 'abduka, wa ana 'ala 'ahdika wa wa'dika mastata'tu, a'udhu bika min sharri ma sana'tu, abu'u laka bini'matika 'alayya, wa abu'u bidhanbi faghfir li fa'innahu la yaghfirudh-dhunuba illa Anta.",
                english: "O Allah, You are my Lord, none has the right to be worshipped except You...",
                urdu: "سید الاستغفار: جو شخص شام کو یقین کے ساتھ یہ پڑھے اور اسی رات فوت ہو جائے تو وہ اہل جنت میں سے ہو گا۔",
                repeat: 1,
                reference: "Sahih al-Bukhari"
            },
            {
                id: "e_audhu_bikalimat",
                arabic: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
                transliteration: "A'udhu bi-kalimatil-lahit-tammati min sharri ma khalaq.",
                english: "I seek refuge in the perfect words of Allah from the evil of that which He has created.",
                urdu: "میں اللہ کے کامل کلمات کی پناہ مانگتا ہوں اس کی پیدا کی ہوئی ہر چیز کے شر سے۔ (کوئی زہریلی چیز یا حاسد نقصان نہیں پہنچا سکے گا)۔",
                repeat: 3,
                reference: "Sahih Muslim (Shield against stings, venomous pests & evil)"
            },
            {
                id: "e_bismillah_ladi",
                arabic: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
                transliteration: "Bismillahil-ladhi la yadurru ma'as-mihi shay'un fil-ardi wa la fis-sama'i wa Huwas-Sami'ul-'Aleem.",
                english: "In the Name of Allah, with Whose Name nothing can cause harm in the earth nor in the heavens...",
                urdu: "اللہ کے نام کے ساتھ جس کے نام سے زمین اور آسمان میں کوئی چیز نقصان نہیں پہنچا سکتی اور وہ خوب سننے والا، جاننے والا ہے۔",
                repeat: 3,
                reference: "Sunan Abi Dawud & At-Tirmidhi"
            }
        ]
    },
    after_salah: {
        title: "After Salah Adhkar",
        titleUr: "نماز کے بعد کے اذکار",
        subtitle: "Supplications right after completing the 5 daily Farz prayers",
        subtitleUr: "پانچوں وقت کی فرض نمازوں کے سلام کے فوراً بعد کے مسنون اذکار",
        icon: "checkmark-done-circle-outline",
        items: [
            {
                id: "s_astaghfirullah",
                arabic: "أَسْتَغْفِرُ اللَّهَ، أَسْتَغْفِرُ اللَّهَ، أَسْتَغْفِرُ اللَّهَ\nاللَّهُمَّ أَنْتَ السَّلاَمُ وَمِنْكَ السَّلاَمُ، تَبَارَكْتَ يَا ذَا الْجَلاَلِ وَالإِكْرَامِ",
                transliteration: "Astaghfirullah (3x). Allahumma antas-Salamu wa minkas-salam, tabarakta ya Dhal-Jalali wal-Ikram.",
                english: "I seek forgiveness from Allah (3 times). O Allah, You are Peace and from You comes peace. Blessed are You, O Owner of majesty and honor.",
                urdu: "میں اللہ سے بخشش مانگتا ہوں (۳ مرتبہ)۔ اے اللہ! تو ہی سلامتی والا ہے اور تجھ ہی سے سلامتی ہے، تو بڑی برکت والا ہے، اے بزرگی اور عزت والے!",
                repeat: 1,
                reference: "Sahih Muslim"
            },
            {
                id: "s_la_ilaha_wahdahu",
                arabic: "لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لاَ مَانِعَ لِمَا أَعْطَيْتَ، وَلاَ مُعْطِيَ لِمَا مَنَعْتَ، وَلاَ يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ",
                transliteration: "La ilaha illallahu wahdahu la shareeka lah, lahul-mulku wa lahul-hamdu wa huwa 'ala kulli shay'in qadeer. Allahumma la mani'a lima a'tayta, wa la mu'tiya lima mana'ta, wa la yanfa'u dhal-jaddi minkal-jadd.",
                english: "There is none worthy of worship except Allah alone, without partner. To Him belongs the dominion and to Him is praise... O Allah, none can withhold what You give, nor can give what You withhold.",
                urdu: "اللہ کے سوا کوئی معبود نہیں وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کی بادشاہی ہے اور اسی کے لیے تعریف ہے، اور وہ ہر چیز پر قادر ہے۔ اے اللہ! جو تو دے اسے کوئی روکنے والا نہیں...",
                repeat: 1,
                reference: "Sahih al-Bukhari & Muslim"
            },
            {
                id: "s_tasbeeh_33",
                arabic: "سُبْحَانَ اللَّهِ (33x) ، الْحَمْدُ لِلَّهِ (33x) ، اللَّهُ أَكْبَرُ (33x)\n\nتَمَامَ الْمِائَةِ: لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
                transliteration: "Subhanallah (33x), Alhamdulillah (33x), Allahu Akbar (33x), and complete 100 with 'La ilaha illallah...'",
                english: "Glory be to Allah (33x), Praise be to Allah (33x), Allah is the Greatest (33x), completed with the declaration of Tawhid.",
                urdu: "سبحان اللہ (۳۳ مرتبہ)، الحمد للہ (۳۳ مرتبہ)، اللہ اکبر (۳۳ مرتبہ) اور سو کا شمار اس کلمہ توحید سے پورا کریں۔ سمندر کے جھاگ جتنے گناہ بھی معاف کر دیے جاتے ہیں۔",
                repeat: 33,
                reference: "Sahih Muslim (Sins are forgiven even if as vast as the sea foam)"
            },
            {
                id: "s_kursi_after_salah",
                arabic: "ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ لَّهُۥ مَا فِى ٱلسَّمَٰوَٰتِ وَمَا فِى ٱلْأَرْضِ مَن ذَا ٱلَّذِى يَشْفَعُ عِندَهُۥٓ إِلَّا بِإِذْنِهِۦ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَىْءٍ مِّنْ عِلْمِهِۦٓ إِلَّا بِمَا شَآءَ وَسِعَ كُرْسِيُّهُ ٱلسَّمَٰوَٰتِ وَٱلْأَرْضَ وَلَا يَـُٔودُهُۥ حِفْظُهُمَا وَهُوَ ٱلْعَلِىُّ ٱلْعَظِيمُ",
                transliteration: "Ayat al-Kursi (Recited once after every obligatory prayer).",
                english: "Recite Ayat al-Kursi following every Farz prayer.",
                urdu: "ہر فرض نماز کے بعد آیت الکرسی کی تلاوت: جو شخص ہر فرض نماز کے بعد آیت الکرسی پڑھے، اسے جنت میں داخل ہونے سے سوائے موت کے کوئی چیز نہیں روکتی۔",
                repeat: 1,
                reference: "Sunan an-Nasa'i (Nothing stands between him and entering Paradise except death)"
            }
        ]
    },
    sleep: {
        title: "Before Sleep Adhkar",
        titleUr: "سونے سے پہلے کی دعائیں",
        subtitle: "Peaceful rest, forgiveness, and protection through the night",
        subtitleUr: "پرامن نیند، حفاظت، اور رات کے وقت بخشش کی مسنون دعائیں",
        icon: "bed-outline",
        items: [
            {
                id: "sl_muawwidhat_blow",
                arabic: "سُورَةُ الإِخْلَاصِ • سُورَةُ الفَلَقِ • سُورَةُ النَّاسِ",
                transliteration: "Cupping hands, reciting 3 Quls, blowing into hands and wiping over the entire body (Repeat 3 times).",
                english: "Recite Surah Al-Ikhlas, Al-Falaq, and An-Nas into cupped palms and wipe all reachable body parts starting from the head and face.",
                urdu: "دونوں ہاتھوں کو جوڑ کر تینوں قل پڑھیں اور پھونک مار کر چہرے اور سر سے شروع کر کے پورے جسم پر ہاتھ پھیریں (۳ مرتبہ کریں)۔",
                repeat: 3,
                reference: "Sahih al-Bukhari"
            },
            {
                id: "sl_bismika_rabbi",
                arabic: "بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ",
                transliteration: "Bismika Rabbi wada'tu janbi wa bika arfa'uh, fa-in amsakta nafsi farhamha, wa in arsaltaha fahfazha bima tahfazu bihi 'ibadakas-salihin.",
                english: "In Your name my Lord, I lie down and in Your name I rise up. If You take my soul, have mercy upon it, and if You return my soul, protect it as You protect Your righteous servants.",
                urdu: "اے میرے رب! تیرے نام کے ساتھ میں نے اپنا پہلو رکھا اور تیرے ہی نام کے ساتھ اٹھوں گا۔ اگر تو میری روح کو روک لے تو اس پر رحم فرما اور اگر تو اسے چھوڑ دے تو اس کی ویسے ہی حفاظت فرما جیسے تو اپنے نیک بندوں کی فرماتا ہے۔",
                repeat: 1,
                reference: "Sahih al-Bukhari & Muslim"
            },
            {
                id: "sl_tasbeeh_fatima",
                arabic: "سُبْحَانَ اللَّهِ (33x) ، الْحَمْدُ لِلَّهِ (33x) ، اللَّهُ أَكْبَرُ (34x)",
                transliteration: "Subhanallah (33x), Alhamdulillah (33x), Allahu Akbar (34x).",
                english: "Recite Subhanallah 33 times, Alhamdulillah 33 times, and Allahu Akbar 34 times before sleeping.",
                urdu: "تسبیح فاطمہ: سونے سے قبل ۳۳ مرتبہ سبحان اللہ، ۳۳ مرتبہ الحمد للہ اور ۳۴ مرتبہ اللہ اکبر پڑھیں۔ تھکاوٹ دور کرنے اور برکت کیلئے خادم سے بہتر ہے۔",
                repeat: 34,
                reference: "Sahih al-Bukhari (Tasbeeh Fatimi: Better than a servant for energy and ease)"
            },
            {
                id: "sl_surah_sajdah_mulk",
                arabic: "سُورَةُ السَّجْدَةِ وَسُورَةُ الْمُلْكِ",
                transliteration: "Surah As-Sajdah and Surah Al-Mulk before sleeping.",
                english: "Recite Surah As-Sajdah and Surah Al-Mulk before going to sleep.",
                urdu: "سونے سے پہلے سورۃ السجدہ اور سورۃ الملک کی تلاوت کریں۔",
                repeat: 1,
                reference: "Before Sleep Adhkar reference"
            },
            {
                id: "sl_ayat_al_kursi",
                arabic: "آیَةُ الْکُرْسِيِّ",
                transliteration: "Ayat al-Kursi (1x).",
                english: "Recite Ayat al-Kursi once before sleeping.",
                urdu: "سونے سے پہلے آیت الکرسی ایک مرتبہ پڑھیں۔",
                repeat: 1,
                reference: "Surah Al-Baqarah (2:255)"
            },
            {
                id: "sl_last_two_baqarah",
                arabic: "آمَنَ الرَّسُولُ بِمَا أُنْزِلَ إِلَيْهِ مِنْ رَبِّهِ وَالْمُؤْمِنُونَ ۚ كُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ لَا نُفَرِّقُ بَيْنَ أَحَدٍ مِنْ رُسُلِهِ ۚ وَقَالُوا سَمِعْنَا وَأَطَعْنَا ۖ غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ (٢٨٥)\nلَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا اكْتَسَبَتْ ۗ رَبَّنَا لَا تُؤَاخِذْنَا إِنْ نَسِينَا أَوْ أَخْطَأْنَا ۚ رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَا إِصْرًا كَمَا حَمَلْتَهُ عَلَى الَّذِينَ مِنْ قَبْلِنَا ۚ رَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِ ۖ وَاعْفُ عَنَّا وَاغْفِرْ لَنَا وَارْحَمْنَا ۚ أَنْتَ مَوْلَانَا فَانْصُرْنَا عَلَى الْقَوْمِ الْكَافِرِينَ (٢٨٦)",
                transliteration: "The last two verses of Surah Al-Baqarah (1x).",
                english: "Recite the last two verses of Surah Al-Baqarah once before sleeping.",
                urdu: "سونے سے پہلے سورۃ البقرہ کی آخری دو آیات ایک مرتبہ پڑھیں۔",
                repeat: 1,
                reference: "Sahih al-Bukhari and Sahih Muslim"
            },
            {
                id: "sl_protection_punishment",
                arabic: "اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ",
                transliteration: "Allahumma qini adhabaka yawma tab'athu ibadak.",
                english: "O Allah, protect me from Your punishment on the day You resurrect Your servants.",
                urdu: "اے اللہ! جس دن تو اپنے بندوں کو اٹھائے گا اس دن مجھے اپنے عذاب سے بچا۔",
                repeat: 1,
                reference: "Sunan Abi Dawud"
            },
            {
                id: "sl_thank_allah_blessing",
                arabic: "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا، وَكَفَانَا، وَآوَانَا",
                transliteration: "Al-hamdu lillahil-ladhi at'amana wa saqana, wa kafana, wa awana.",
                english: "All praise is for Allah, Who provided us food and drink, sufficed us, and sheltered us.",
                urdu: "تمام تعریفیں اللہ کے لیے ہیں جس نے ہمیں کھلایا پلایا، کافی ہوا اور پناہ دی۔",
                repeat: 3,
                reference: "Sahih Muslim"
            },
            {
                id: "sl_protect_four_evils",
                arabic: "اللَّهُمَّ فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ",
                transliteration: "Allahumma fatiras-samawati wal-ard, alimal-ghaybi wash-shahadah, rabba kulli shay'in wa malikah, a'udhu bika min sharri nafsi wa min sharri ash-shaytani wa shirkih.",
                english: "O Allah, Creator of the heavens and earth, I seek refuge in You from the evil of my soul, Satan, and his association of partners.",
                urdu: "اے اللہ! میں اپنے نفس کے شر، شیطان کے شر اور اس کے شرک سے تیری پناہ مانگتا ہوں۔",
                repeat: 1,
                reference: "Sahih Muslim"
            },
            {
                id: "sl_protection_evil_debt",
                arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِوَجْهِكَ الْكَرِيمِ وَكَلِمَاتِكَ التَّامَّةِ مِنْ شَرِّ مَا أَنْتَ آخِذٌ بِنَاصِيَتِهِ",
                transliteration: "Allahumma inni a'udhu bi-wajhikal-karim wa kalimatikat-tammah min sharri ma anta akhidhun bi-nasiyatih.",
                english: "O Allah, I seek protection by Your Noble Countenance and perfect words from the evil of all that You control. You remove debt and sin.",
                urdu: "اے اللہ! میں تیرے بزرگ چہرے اور تیرے کامل کلمات کے ذریعے ہر اس چیز کے شر سے پناہ مانگتا ہوں جسے تو قابو میں رکھتا ہے، اور قرض و گناہ دور کرنے والا تو ہی ہے۔",
                repeat: 1,
                reference: "Sunan Abi Dawud"
            }
        ]
    },
    everyday_duas: {
        title: "Everyday Prophetic Duas",
        titleUr: "روزمرہ کی مسنون دعائیں",
        subtitle: "Sunnah supplications for daily routines, actions, and milestones",
        subtitleUr: "سونے جاگنے، کھانے پینے، گھر اور سفر کے معمولات کی نبوی دعائیں",
        icon: "heart-circle-outline",
        items: [
            {
                id: "d_waking_up",
                arabic: "الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ",
                transliteration: "Alhamdu lillahil-ladhi ahyana ba'da ma amatana wa ilayhin-nushoor.",
                english: "All praise is due to Allah Who gave us life after having given us death, and unto Him is the resurrection.",
                urdu: "تمام تعریفیں اللہ کے لیے ہیں جس نے ہمیں مارنے (سلانے) کے بعد زندہ کیا اور اسی کی طرف اٹھ کر جانا ہے۔",
                repeat: 1,
                reference: "Sahih al-Bukhari (Upon Waking Up)"
            },
            {
                id: "d_entering_home",
                arabic: "بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى رَبِّنَا تَوَكَّلْنَا",
                transliteration: "Bismillahi walajna, wa bismillahi kharajna, wa 'ala Rabbina tawakkalna.",
                english: "In the name of Allah we enter, in the name of Allah we leave, and upon our Lord we rely.",
                urdu: "ہم اللہ کے نام کے ساتھ داخل ہوئے اور اللہ کے نام کے ساتھ ہی نکلے، اور اپنے رب پر ہی ہم نے بھروسہ کیا۔",
                repeat: 1,
                reference: "Sunan Abi Dawud (Entering Home)"
            },
            {
                id: "d_leaving_home",
                arabic: "بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
                transliteration: "Bismillahi tawakkaltu 'alallahi, wa la hawla wa la quwwata illa billah.",
                english: "In the name of Allah, I place my trust in Allah; there is no power and no strength except with Allah.",
                urdu: "اللہ کے نام سے میں نکلتا ہوں، میں نے اللہ پر بھروسہ کیا، اور اللہ کے سوا برائی سے بچنے اور نیکی کرنے کی کوئی طاقت نہیں۔",
                repeat: 1,
                reference: "Sunan Abi Dawud & At-Tirmidhi (Leaving Home)"
            },
            {
                id: "d_eating",
                arabic: "بِسْمِ اللَّهِ (وَعَلَى بَرَكَةِ اللَّهِ)\n\nعِنْدَ الفَرَاغِ: الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ",
                transliteration: "Before eating: 'Bismillah'. After eating: 'Alhamdu lillahil-ladhi at'amani hadha wa razaqanihi min ghayri hawlin minni wa la quwwah.'",
                english: "Before eating: In the Name of Allah. After eating: All praise is due to Allah Who gave me this food and provided it for me without any power or strength from myself.",
                urdu: "کھانے سے پہلے: اللہ کے نام کے ساتھ اور اللہ کی برکت پر۔ کھانے کے بعد: تمام تعریفیں اللہ کے لیے ہیں جس نے مجھے یہ کھانا کھلایا اور بغیر میری طاقت کے رزق عطا فرمایا۔",
                repeat: 1,
                reference: "Sunan Abi Dawud & At-Tirmidhi (Before & After Meals)"
            },
            {
                id: "d_bathroom_enter_exit",
                arabic: "عِنْدَ الدُّخُولِ: اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ\n\nعِنْدَ الْخُرُوجِ: غُفْرَانَكَ",
                transliteration: "Entering: 'Allahumma inni a'udhu bika minal-khubthi wal-khaba'ith'. Exiting: 'Ghufranak'.",
                english: "Entering: O Allah, I seek refuge in You from the male and female impure spirits. Exiting: I seek Your forgiveness.",
                urdu: "بیت الخلاء داخل ہوتے وقت: اے اللہ! میں ناپاک جنات (نر و مادہ) کے شر سے تیری پناہ مانگتا ہوں۔ نکلتے وقت: اے اللہ میں تیری بخشش کا طلبگار ہوں۔",
                repeat: 1,
                reference: "Sahih al-Bukhari & Muslim (Bathroom Sunnah)"
            },
            {
                id: "d_travel",
                arabic: "سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَٰذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَىٰ رَبِّنَا لَمُنقَلِبُونَ",
                transliteration: "Subhanal-ladhi sakh-khara lana hadha wa ma kunna lahu muqrinin, wa inna ila Rabbina lamunqalibun.",
                english: "Glory to Him Who has subjected this to us, whereas we could not have done so by ourselves, and indeed unto our Lord we shall return.",
                urdu: "پاک ہے وہ ذات جس نے اس سواری کو ہمارے تابع کر دیا حالانکہ ہم اسے قابو کرنے والے نہ تھے، اور بے شک ہم اپنے رب کی طرف ہی لوٹ کر جانے والے ہیں۔",
                repeat: 1,
                reference: "Surah Az-Zukhruf (43:13-14) | Sahih Muslim (Travel)"
            }
        ]
    },
    hardship_anxiety: {
        title: "Hardship & Anxiety",
        titleUr: "پریشانی اور غم کی دعائیں",
        subtitle: "Authentic Sunnah duas for times of distress, sorrow, depression, and hardship",
        subtitleUr: "غم، پریشانی، بے چینی اور مشکل کے وقت کی مسنون دعائیں",
        icon: "shield-checkmark-outline",
        items: [
            {
                id: "h_yunus",
                arabic: "لَا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ",
                transliteration: "La ilaha illa Anta subhanaka inni kuntu minaz-zalimeen.",
                english: "There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.",
                urdu: "تیرے سوا کوئی معبود نہیں، تو پاک ہے، بے شک میں ہی ظالموں (قصورواروں) میں سے تھا۔",
                repeat: 3,
                reference: "Surah Al-Anbiya (21:87) | Jami` at-Tirmidhi (Dua Yunus: Relieves distress)"
            },
            {
                id: "h_karb",
                arabic: "لَا إِلَهَ إِلَّا اللَّهُ الْعَظِيمُ الْحَلِيمُ، لَا إِلَهَ إِلَّا اللَّهُ رَبُّ الْعَرْشِ الْعَظِيمِ، لَا إِلَهَ إِلَّا اللَّهُ رَبُّ السَّمَاوَاتِ وَرَبُّ الْأَرْضِ وَرَبُّ الْعَرْشِ الْكَرِيمِ",
                transliteration: "La ilaha illallahul-'Azeemul-Haleem. La ilaha illallahu Rabbul-'Arshil-'Azeem. La ilaha illallahu Rabbus-samawati wa Rabbul-ardi wa Rabbul-'Arshil-Kareem.",
                english: "None has the right to be worshipped except Allah, the Magnificent, the Forbearing. None has the right to be worshipped except Allah, Lord of the Magnificent Throne. None has the right to be worshipped except Allah, Lord of the heavens and Lord of the earth, and Lord of the Noble Throne.",
                urdu: "اللہ کے سوا کوئی معبود نہیں جو عظمت والا اور بردبار ہے۔ اللہ کے سوا کوئی معبود نہیں جو عرش عظیم کا رب ہے۔ اللہ کے سوا کوئی معبود نہیں جو آسمانوں کا رب اور زمین کا رب اور عرش کریم کا رب ہے۔",
                repeat: 1,
                reference: "Sahih al-Bukhari & Sahih Muslim (Dua al-Karb at times of distress)"
            },
            {
                id: "h_anxiety",
                arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ",
                transliteration: "Allahumma inni a'udhu bika minal-hammi wal-hazan, wal-'ajzi wal-kasal, wal-bukhli wal-jubn, wa dala'id-dayni wa ghalabatir-rijal.",
                english: "O Allah, I seek refuge in You from anxiety and sorrow, from inability and laziness, from miserliness and cowardice, from the burden of debt and from being overpowered by men.",
                urdu: "اے اللہ! میں پریشانی اور غم سے، عاجزی اور سستی سے، بخل اور بزدلی سے، اور قرض کے بوجھ اور لوگوں کے دباؤ سے تیری پناہ مانگتا ہوں۔",
                repeat: 1,
                reference: "Sahih al-Bukhari (Supplication for removal of anxiety and grief)"
            },
            {
                id: "h_rahmah",
                arabic: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ",
                transliteration: "Ya Hayyu Ya Qayyumu bi-rahmatika astagheeth, aslih li sha'ni kullahu, wa la takilni ila nafsi tarfata 'ayn.",
                english: "O Ever-Living, O Sustainer of all, by Your mercy I seek relief. Rectify for me all of my affairs and do not leave me to myself even for the blink of an eye.",
                urdu: "اے ہمیشہ زندہ رہنے والے! اے کائنات کے سنبھالنے والے! میں تیری رحمت کے وسیلے سے فریاد کرتا ہوں، میرے تمام احوال درست فرما دے اور پلک جھپکنے کی دیر بھی مجھے میرے نفس کے حوالے نہ کر۔",
                repeat: 1,
                reference: "Sunan an-Nasa'i & Al-Hakim (Authentic)"
            },
            {
                id: "h_hasbunallah",
                arabic: "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ",
                transliteration: "Hasbunallahu wa ni'mal-wakeel.",
                english: "Allah is sufficient for us, and He is the best Disposer of affairs.",
                urdu: "ہمیں اللہ کافی ہے اور وہ بہترین کارساز ہے۔",
                repeat: 7,
                reference: "Surah Ali 'Imran (3:173) | Sahih al-Bukhari"
            },
            {
                id: "h_ease",
                arabic: "اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلاً، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلاً",
                transliteration: "Allahumma la sahla illa ma ja'altahu sahla, wa Anta taj'alul-hazna idha shi'ta sahla.",
                english: "O Allah, there is nothing easy except what You make easy, and You make the sorrow and difficulty easy whenever You will.",
                urdu: "اے اللہ! کوئی چیز آسان نہیں مگر جسے تو آسان بنا دے، اور تو جب چاہے مشکل اور پریشانی کو آسان فرما دیتا ہے۔",
                repeat: 1,
                reference: "Sahih Ibn Hibban"
            }
        ]
    }
};

// Keep the Before Sleep set aligned with the requested recitation text and counts.
const beforeSleepUpdates: Record<string, Partial<AzkarItem>> = {
    sl_surah_sajdah_mulk: {
        arabic: "الٓمٓ تَنْزِيلُ ... (سورة السجدة)\nتَبَارَكَ الَّذِي ... (سورة الملك)",
        transliteration: "Surah As-Sajdah and Surah Al-Mulk (1x).",
        english: "Recite Surah As-Sajdah and Surah Al-Mulk before sleeping for intercession and protection.",
        repeat: 1,
        reference: "Before Sleep Adhkar reference"
    },
    sl_ayat_al_kursi: {
        arabic: "أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ. اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ، لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ، لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ، مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ، يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ، وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ، وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ، وَلَا يَئُودُهُ حِفْظُهُمَا، وَهُوَ الْعَلِيُّ الْعَظِيمُ.",
        transliteration: "Ayat al-Kursi (1x).",
        english: "Recite Ayat al-Kursi once for protection throughout the night until morning.",
        repeat: 1,
        reference: "Surah Al-Baqarah (2:255)"
    },
    sl_last_two_baqarah: {
        transliteration: "The last two verses of Surah Al-Baqarah (2:285-286), 1x.",
        english: "Recite the last two verses of Surah Al-Baqarah at night as a shield of sufficiency.",
        repeat: 1,
        reference: "Surah Al-Baqarah (2:285-286)"
    },
    sl_protection_punishment: {
        arabic: "اَللّٰهُمَّ قِنِيْ عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ.",
        transliteration: "Allahumma qini adhabaka yawma tab'athu ibadak.",
        english: "O Allah, protect me from Your punishment on the day You resurrect Your servants.",
        repeat: 3,
        reference: "Sunan Abi Dawud"
    },
    sl_thank_allah_blessing: {
        arabic: "اَلْحَمْدُ لِلّٰهِ الَّذِيْ أَطْعَمَنَا وَسَقَانَا، وَكَفَانَا، وَآوَانَا، فَكَمْ مِّمَّنْ لَا كَافِيَ لَهُ وَلَا مُؤْوِيَ.",
        transliteration: "Al-hamdu lillahil-ladhi at'amana wa saqana, wa kafana, wa awana.",
        english: "All praise is for Allah, Who provided us food and drink, sufficed us, and sheltered us.",
        repeat: 1,
        reference: "Sahih Muslim"
    },
    sl_protect_four_evils: {
        arabic: "اَللّٰهُمَّ فَاطِرَ السَّمٰوَاتِ وَالْأَرْضِ، عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، رَبَّ كُلِّ شَيْءٍ وَّمَلِيْكَهُ، أَشْهَدُ أَنْ لَّا إِلٰهَ إِلَّا أَنْتَ، أَعُوْذُ بِكَ مِنْ شَرِّ نَفْسِيْ، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ، وَأَنْ أَقْتَرِفَ عَلَىٰ نَفْسِيْ سُوْءًا أَوْ أَجُرَّهُ إِلَىٰ مُسْلِمٍ.",
        transliteration: "Allahumma fatiras-samawati wal-ard, alimal-ghaybi wash-shahadah, rabba kulli shay'in wa malikah, a'udhu bika min sharri nafsi wa min sharri ash-shaytani wa shirkih.",
        english: "O Allah, Creator of the heavens and earth, I seek refuge in You from the evil of my soul, Satan, and his association of partners.",
        repeat: 1,
        reference: "Sahih Muslim"
    },
    sl_protection_evil_debt: {
        arabic: "اَللّٰهُمَّ رَبَّ السَّمٰوَاتِ وَرَبَّ الْأَرْضِ وَرَبَّ الْعَرْشِ الْعَظِيْمِ، رَبَّنَا وَرَبَّ كُلِّ شَيْءٍ، فَالِقَ الْحَبِّ وَالنَّوَىٰ، وَمُنْزِلَ التَّوْرَاةِ وَالْإِنْجِيْلِ وَالْفُرْقَانِ، أَعُوْذُ بِكَ مِنْ شَرِّ كُلِّ شَيْءٍ أَنْتَ آخِذٌ بِنَاصِيَتِهِ، اَللّٰهُمَّ أَنْتَ الْأَوَّلُ فَلَيْسَ قَبْلَكَ شَيْءٌ، وَأَنْتَ الْآخِرُ فَلَيْسَ بَعْدَكَ شَيْءٌ، وَأَنْتَ الظَّاهِرُ فَلَيْسَ فَوْقَكَ شَيْءٌ، وَأَنْتَ الْبَاطِنُ فَلَيْسَ دُوْنَكَ شَيْءٌ، اِقْضِ عَنَّا الدَّيْنَ وَأَغْنِنَا مِنَ الْفَقْرِ.",
        transliteration: "Allahumma rabban-samawati wa rabban-ardi wa rabbal-arshil-azim, rabbana wa rabba kulli shay, faliqal-habbi wan-nawa, wa munzilat-tawrati wal-injili wal-furqan, a'udhu bika min sharri kulli shay'in anta akhidhun binasiyatih. Allahumma antal-awwalu falaysa qablaka shay, wa antal-akhir falaysa ba'daka shay, wa antaz-zahiru falaysa fawqaka shay, wa antal-batinu falaysa dunaka shay, iqdi annad-dayna wa aghnina minal-faqr.",
        english: "O Allah, Lord of the heavens, earth, and mighty throne, protect me from the evil of everything You control, settle our debt, and enrich us from poverty.",
        repeat: 1,
        reference: "Sahih Muslim"
    }
};

azkarCollections.sleep.items = azkarCollections.sleep.items.map((item) => ({
    ...item,
    ...(beforeSleepUpdates[item.id] || {}),
}));

if (!azkarCollections.sleep.items.some((item) => item.id === 'sl_core_sleep_dua')) {
    azkarCollections.sleep.items.push({
        id: 'sl_core_sleep_dua',
        arabic: "اللَّهُمَّ بِاسْمِكَ أَمُوتُ وَأَحْيَا",
        transliteration: "Allahumma bismika amutu wa ahya (1x).",
        english: "In Your name, O Allah, I die and I live.",
        urdu: "اے اللہ! تیرے ہی نام کے ساتھ مرتا اور جیتا ہوں۔",
        repeat: 1,
        reference: "Sahih al-Bukhari"
    });
}

const morningUpdates: Record<string, Partial<AzkarItem>> = {
    m_kursi: { arabic: "أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ. اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ، لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ، لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ، مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ، يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ، وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ، وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ، وَلَا يَئُودُهُ حِفْظُهُمَا، وَهُوَ الْعَلِيُّ الْعَظِيمُ.", repeat: 1, reference: "Surah Al-Baqarah (2:255)" },
    m_muawwidhat: { repeat: 3, reference: "Sunan Abi Dawud and Jami` at-Tirmidhi" },
    m_sayyidul_istighfar: { repeat: 1, reference: "Sahih al-Bukhari (6306)" },
    m_ya_hayyu: { arabic: "يَا حَيُّ يَا قَيُّومُ، بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ", repeat: 1, reference: "Sunan an-Nasa'i and Al-Hakim" },
    m_raditu: { repeat: 3, reference: "Sunan Abi Dawud and Jami` at-Tirmidhi" },
    m_bismillah_ladi: { repeat: 3, reference: "Sunan Abi Dawud and Jami` at-Tirmidhi" },
    m_anxiety: { arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَأَعُوذُ بِكَ مِنَ الْعَجْزِ وَالْكَسَلِ، وَأَعُوذُ بِكَ مِنَ الْجُبْنِ وَالْبُخْلِ، وَأَعُوذُ بِكَ مِنْ غَلَبَةِ الدَّيْنِ وَقَهْرِ الرِّجَالِ.", transliteration: "Allahumma inni a'udhu bika minal-hammi wal-hazan, wal-ajzi wal-kasal, wal-jubni wal-bukhl, wa ghalabatid-dayni wa qahrir-rijal.", english: "O Allah, I seek refuge in You from anxiety, sorrow, incapacity, laziness, cowardice, miserliness, the burden of debt, and being overpowered by people.", repeat: 1, reference: "Sahih al-Bukhari" },
    m_afiyah: { arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي وَآمِنْ رَوْعَاتِي، وَاحْفَظْنِي مِنْ بَيْنِ يَدَيَّ وَمِنْ خَلْفِي وَعَنْ يَمِينِي وَعَنْ شِمَالِي وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي.", transliteration: "Allahumma inni as'alukal-afiyata fid-dunya wal-akhirah.", english: "O Allah, I ask You for well-being in this world and the Hereafter, and protection for my religion, family, wealth, and from every direction.", repeat: 1, reference: "Sunan Abi Dawud (5074)" },
    m_tawhid: { arabic: "أَصْبَحْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ.", transliteration: "Asbahna ala fitratil-Islam, wa kalimatil-ikhlas, wa dini nabiyyina Muhammad, wa millati abina Ibrahim.", english: "We begin the morning upon the natural way of Islam, the word of sincerity, the religion of our Prophet Muhammad, and the way of our father Ibrahim.", repeat: 1, reference: "Musnad Ahmad" },
    m_praise_morning: { arabic: "أَصْبَحْتُ أُثْنِي عَلَيْكَ حَمْدًا، وَأَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ.", transliteration: "Asbahtu uthni alayka hamdan, wa ash-hadu an la ilaha illallah.", english: "I begin the morning praising You, and I bear witness that there is no deity except Allah.", repeat: 3, reference: "Sunan Abi Dawud" },
    m_good_day: { arabic: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.", transliteration: "Asbahna wa asbahal-mulku lillah, wal-hamdu lillah, la ilaha illallahu wahdahu la sharika lah.", english: "We enter the morning and all sovereignty belongs to Allah. Praise is for Allah. There is no deity except Allah alone, without partner.", repeat: 1, reference: "Sahih Muslim" },
    m_bless_day: { arabic: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذَا الْيَوْمِ، فَتْحَهُ وَنَصْرَهُ وَنُورَهُ وَبَرَكَتَهُ وَهُدَاهُ.", transliteration: "Asbahna wa asbahal-mulku lillahi rabbil-alamin. Allahumma inni as'aluka khayra hadhal-yawm.", english: "We enter the morning and all sovereignty belongs to Allah, Lord of the worlds. O Allah, I ask You for the good, victory, light, blessing, and guidance of this day.", repeat: 1, reference: "Sunan Abi Dawud" },
    m_shahada: { arabic: "اللَّهُمَّ إِنِّي أَصْبَحْتُ أُشْهِدُكَ وَأُشْهِدُ حَمَلَةَ عَرْشِكَ وَمَلَائِكَتَكَ وَجَمِيعَ خَلْقِكَ أَنَّكَ أَنْتَ اللَّهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ.", transliteration: "Allahumma inni asbahtu ush-hiduka wa ush-hidu hamalata arshika wa mala'ikataka wa jami'a khalqik.", english: "O Allah, I enter the morning calling You, Your bearers of the Throne, Your angels, and all creation to witness that You are Allah, without partner, and Muhammad is Your servant and Messenger.", repeat: 4, reference: "Sunan Abi Dawud" },
    m_bika_asbahna: { arabic: "اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ.", transliteration: "Allahumma bika asbahna wa bika amsayna, wa bika nahya wa bika namut, wa ilaykan-nushur.", english: "O Allah, by You we enter the morning and evening, by You we live and die, and to You is the resurrection.", repeat: 1, reference: "Jami` at-Tirmidhi" },
    m_health: { arabic: "اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ.", transliteration: "Allahumma afini fi badani, Allahumma afini fi sam'i, Allahumma afini fi basari, la ilaha illa ant.", english: "O Allah, grant health to my body, hearing, and sight. There is no deity except You.", repeat: 3, reference: "Sunan Abi Dawud" },
    m_hasbi: { arabic: "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.", transliteration: "Hasbiyallahu la ilaha illa Huwa, alayhi tawakkaltu, wa Huwa Rabbul-Arshil-Azeem.", english: "Allah is sufficient for me. There is no deity except Him. Upon Him I rely, and He is Lord of the Mighty Throne.", repeat: 7, reference: "Sunan Abi Dawud" },
    m_lailaha_100: { arabic: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.", transliteration: "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamd, wa Huwa ala kulli shay'in qadir.", english: "There is no deity except Allah alone, without partner. To Him belongs sovereignty and praise, and He is over all things capable.", repeat: 100, reference: "Sahih al-Bukhari and Sahih Muslim" },
    m_tasbih_100: { arabic: "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَاللَّهُ أَكْبَرُ.", transliteration: "Subhanallah, walhamdulillah, wallahu akbar.", english: "Glory is to Allah, praise is for Allah, and Allah is the Greatest.", repeat: 100, reference: "Sahih Muslim" },
    m_istighfar_100: { arabic: "أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ.", transliteration: "Astaghfirullaha wa atubu ilayh.", english: "I seek Allah's forgiveness and repent to Him.", repeat: 100, reference: "Sahih Muslim" }
};

const morningItems = azkarCollections.morning.items.map((item) => ({ ...item, ...(morningUpdates[item.id] || {}) }));
const morningUrdu: Record<string, string> = {
    m_anxiety: "اے اللہ! میں پریشانی، غم، کمزوری، سستی، بزدلی، بخل، قرض کے بوجھ اور لوگوں کے غلبے سے تیری پناہ مانگتا ہوں۔",
    m_afiyah: "اے اللہ! میں دنیا اور آخرت میں عافیت مانگتا ہوں، اور اپنے دین، دنیا، اہل و مال کی حفاظت چاہتا ہوں۔",
    m_tawhid: "ہم اسلام کی فطرت، کلمۂ اخلاص، اپنے نبی محمد ﷺ کے دین اور ابراہیم علیہ السلام کی ملت پر صبح کرتے ہیں۔",
    m_praise_morning: "میں صبح تیری حمد بیان کرتے ہوئے کرتا ہوں اور گواہی دیتا ہوں کہ اللہ کے سوا کوئی معبود نہیں۔",
    m_good_day: "ہم نے صبح کی اور بادشاہی اللہ ہی کی ہے۔ تمام تعریف اللہ کے لیے ہے اور وہ ہر چیز پر قادر ہے۔",
    m_bless_day: "اے اللہ! میں آج کے دن کی بھلائی، فتح، نصرت، نور، برکت اور ہدایت مانگتا ہوں۔",
    m_shahada: "اے اللہ! میں تجھے، تیرے فرشتوں اور تمام مخلوق کو گواہ بناتا ہوں کہ تو ہی اللہ ہے اور محمد ﷺ تیرے بندے اور رسول ہیں۔",
    m_bika_asbahna: "اے اللہ! تیرے ہی ذریعے ہم صبح کرتے ہیں، تیرے ہی ذریعے شام کرتے ہیں، تیرے ہی ذریعے جیتے اور مرتے ہیں، اور تیری طرف اٹھنا ہے۔",
    m_health: "اے اللہ! میرے جسم، سماعت اور بصارت کو عافیت دے، تیرے سوا کوئی معبود نہیں۔",
    m_hasbi: "میرے لیے اللہ کافی ہے، اس کے سوا کوئی معبود نہیں۔ میں اسی پر بھروسہ کرتا ہوں اور وہ عرش عظیم کا رب ہے۔",
    m_lailaha_100: "اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، بادشاہی اور حمد اسی کے لیے ہے۔",
    m_tasbih_100: "اللہ پاک ہے، تمام حمد اللہ کے لیے ہے اور اللہ سب سے بڑا ہے۔",
    m_istighfar_100: "میں اللہ سے بخشش مانگتا ہوں اور اسی کی طرف توبہ کرتا ہوں۔"
};
const morningAdditions: AzkarItem[] = [
    { id: 'm_anxiety', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_afiyah', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_tawhid', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_praise_morning', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_good_day', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_bless_day', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_shahada', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_bika_asbahna', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_health', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_hasbi', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_lailaha_100', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_tasbih_100', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' },
    { id: 'm_istighfar_100', arabic: '', transliteration: '', english: '', urdu: '', repeat: 1, reference: '' }
].map((item) => ({ ...item, ...(morningUpdates[item.id] || {}), urdu: morningUrdu[item.id] || item.urdu }));
azkarCollections.morning.items = [...morningItems, ...morningAdditions.filter((addition) => !morningItems.some((item) => item.id === addition.id))].map((item) => ({
    ...item,
    arabic: item.arabic || '',
    transliteration: item.transliteration || '',
    english: item.english || '',
    urdu: item.urdu || '',
    reference: item.reference || '',
}));

const eveningAdditions: AzkarItem[] = [
    { id: 'e_anxiety', arabic: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَأَعُوذُ بِكَ مِنَ الْعَجْزِ وَالْكَسَلِ، وَأَعُوذُ بِكَ مِنَ الْجُبْنِ وَالْبُخْلِ، وَأَعُوذُ بِكَ مِنْ غَلَبَةِ الدَّيْنِ وَقَهْرِ الرِّجَالِ.', transliteration: "Allahumma inni a'udhu bika minal-hammi wal-hazan, wal-ajzi wal-kasal, wal-jubni wal-bukhl, wa ghalabatid-dayni wa qahrir-rijal.", english: 'O Allah, I seek refuge in You from anxiety, sorrow, incapacity, laziness, cowardice, miserliness, debt, and being overpowered by people.', urdu: 'اے اللہ! میں پریشانی، غم، کمزوری، سستی، بزدلی، بخل، قرض اور لوگوں کے غلبے سے تیری پناہ مانگتا ہوں۔', repeat: 1, reference: 'Sahih al-Bukhari' },
    { id: 'e_afiyah', arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، وَأَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي.', transliteration: 'Allahumma inni as alukal-afiyata fid-dunya wal-akhirah.', english: 'O Allah, I ask You for well-being and protection in this world and the Hereafter.', urdu: 'اے اللہ! میں دنیا اور آخرت میں عافیت اور اپنے دین، دنیا، اہل و مال کی حفاظت مانگتا ہوں۔', repeat: 1, reference: 'Sunan Abi Dawud' },
    { id: 'e_tawhid', arabic: 'أَمْسَيْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ.', transliteration: 'Amsayna ala fitratil-Islam, wa kalimatil-ikhlas, wa dini nabiyyina Muhammad, wa millati abina Ibrahim.', english: 'We enter the evening upon the natural way of Islam, the word of sincerity, the religion of our Prophet Muhammad, and the way of Ibrahim.', urdu: 'ہم اسلام کی فطرت، کلمۂ اخلاص، اپنے نبی محمد ﷺ کے دین اور ابراہیم علیہ السلام کی ملت پر شام کرتے ہیں۔', repeat: 1, reference: 'Musnad Ahmad' },
    { id: 'e_praise_evening', arabic: 'أَمْسَيْتُ أُثْنِي عَلَيْكَ حَمْدًا، وَأَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ.', transliteration: 'Amsaytu uthni alayka hamdan, wa ash-hadu an la ilaha illallah.', english: 'I enter the evening praising You, and I bear witness that there is no deity except Allah.', urdu: 'میں شام تیری حمد بیان کرتے ہوئے کرتا ہوں اور گواہی دیتا ہوں کہ اللہ کے سوا کوئی معبود نہیں۔', repeat: 3, reference: 'Sunan Abi Dawud' },
    { id: 'e_good_evening', arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.', transliteration: 'Amsayna wa amsal-mulku lillah, wal-hamdu lillah, la ilaha illallahu wahdahu la sharika lah.', english: 'We enter the evening and all sovereignty belongs to Allah. Praise is for Allah, and He is over all things capable.', urdu: 'ہم نے شام کی اور بادشاہی اللہ ہی کی ہے۔ تمام تعریف اللہ کے لیے ہے اور وہ ہر چیز پر قادر ہے۔', repeat: 1, reference: 'Sahih Muslim' },
    { id: 'e_bless_evening', arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذِهِ اللَّيْلَةِ، فَتْحَهَا وَنَصْرَهَا وَنُورَهَا وَبَرَكَتَهَا وَهُدَاهَا.', transliteration: 'Amsayna wa amsal-mulku lillahi rabbil-alamin. Allahumma inni as aluka khayra hadhihil-laylah.', english: 'We enter the evening and all sovereignty belongs to Allah, Lord of the worlds. O Allah, I ask You for the good, victory, light, blessing, and guidance of this night.', urdu: 'اے اللہ! میں اس رات کی بھلائی، فتح، نصرت، نور، برکت اور ہدایت مانگتا ہوں۔', repeat: 1, reference: 'Sunan Abi Dawud' },
    { id: 'e_shahada', arabic: 'اللَّهُمَّ إِنِّي أَمْسَيْتُ أُشْهِدُكَ وَأُشْهِدُ حَمَلَةَ عَرْشِكَ وَمَلَائِكَتَكَ وَجَمِيعَ خَلْقِكَ أَنَّكَ أَنْتَ اللَّهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ.', transliteration: 'Allahumma inni amsaytu ush-hiduka wa ush-hidu hamalata arshika wa mala ikataka wa jami a khalqik.', english: 'O Allah, I enter the evening calling You, Your angels, and all creation to witness that You are Allah without partner and Muhammad is Your servant and Messenger.', urdu: 'اے اللہ! میں تجھے، تیرے فرشتوں اور تمام مخلوق کو گواہ بناتا ہوں کہ تو ہی اللہ ہے اور محمد ﷺ تیرے بندے اور رسول ہیں۔', repeat: 4, reference: 'Sunan Abi Dawud' },
    { id: 'e_bika_amsayna', arabic: 'اللَّهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ.', transliteration: 'Allahumma bika amsayna wa bika asbahna, wa bika nahya wa bika namut, wa ilaykal-masir.', english: 'O Allah, by You we enter the evening and morning, by You we live and die, and to You is the return.', urdu: 'اے اللہ! تیرے ہی ذریعے ہم شام اور صبح کرتے، جیتے اور مرتے ہیں، اور تیری طرف لوٹنا ہے۔', repeat: 1, reference: 'Jami at-Tirmidhi' },
    { id: 'e_health', arabic: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ.', transliteration: 'Allahumma afini fi badani, Allahumma afini fi sam i, Allahumma afini fi basari, la ilaha illa ant.', english: 'O Allah, grant health to my body, hearing, and sight. There is no deity except You.', urdu: 'اے اللہ! میرے جسم، سماعت اور بصارت کو عافیت دے، تیرے سوا کوئی معبود نہیں۔', repeat: 3, reference: 'Sunan Abi Dawud' },
    { id: 'e_hasbi', arabic: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.', transliteration: 'Hasbiyallahu la ilaha illa Huwa, alayhi tawakkaltu, wa Huwa Rabbul-Arshil-Azeem.', english: 'Allah is sufficient for me. There is no deity except Him. Upon Him I rely, and He is Lord of the Mighty Throne.', urdu: 'میرے لیے اللہ کافی ہے، اس کے سوا کوئی معبود نہیں۔ میں اسی پر بھروسہ کرتا ہوں۔', repeat: 7, reference: 'Sunan Abi Dawud' },
    { id: 'e_subhanallah_100', arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.', transliteration: 'Subhanallahi wa bihamdih.', english: 'Glory is to Allah and praise is His.', urdu: 'اللہ پاک ہے اور اسی کے لیے حمد ہے۔', repeat: 100, reference: 'Sahih Muslim' },
    { id: 'e_lailaha_100', arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.', transliteration: 'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamd, wa Huwa ala kulli shay in qadir.', english: 'There is no deity except Allah alone, without partner. To Him belongs sovereignty and praise, and He is over all things capable.', urdu: 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، بادشاہی اور حمد اسی کے لیے ہے۔', repeat: 100, reference: 'Sahih al-Bukhari and Sahih Muslim' },
    { id: 'e_tasbih_100', arabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَاللَّهُ أَكْبَرُ.', transliteration: 'Subhanallah, walhamdulillah, wallahu akbar.', english: 'Glory is to Allah, praise is for Allah, and Allah is the Greatest.', urdu: 'اللہ پاک ہے، تمام حمد اللہ کے لیے ہے اور اللہ سب سے بڑا ہے۔', repeat: 100, reference: 'Sahih Muslim' },
    { id: 'e_istighfar_100', arabic: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ.', transliteration: 'Astaghfirullaha wa atubu ilayh.', english: 'I seek Allah s forgiveness and repent to Him.', urdu: 'میں اللہ سے بخشش مانگتا ہوں اور اسی کی طرف توبہ کرتا ہوں۔', repeat: 100, reference: 'Sahih Muslim' }
];
azkarCollections.evening.items = [...azkarCollections.evening.items, ...eveningAdditions.filter((addition) => !azkarCollections.evening.items.some((item) => item.id === addition.id))];

const afterSalahAdditions: AzkarItem[] = [
    { id: 's_dua_adhkar_2', arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ.', transliteration: "La ilaha illallahu wahdahu la sharika lah... Allahumma la mani'a lima a'tayta, wa la mu'tiya lima mana'ta.", english: 'There is no deity except Allah alone. O Allah, none can withhold what You give, nor give what You withhold.', urdu: 'اللہ کے سوا کوئی معبود نہیں۔ اے اللہ! جو تو عطا کرے اسے کوئی روک نہیں سکتا اور جو تو روک دے اسے کوئی عطا نہیں کر سکتا۔', repeat: 1, reference: 'Sahih al-Bukhari and Sahih Muslim' },
    { id: 's_dua_adhkar_3', arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ، لَا إِلَهَ إِلَّا اللَّهُ، وَلَا نَعْبُدُ إِلَّا إِيَّاهُ، لَهُ النِّعْمَةُ وَلَهُ الْفَضْلُ وَلَهُ الثَّنَاءُ الْحَسَنُ، لَا إِلَهَ إِلَّا اللَّهُ مُخْلِصِينَ لَهُ الدِّينَ وَلَوْ كَرِهَ الْكَافِرُونَ.', transliteration: "La ilaha illallahu wahdahu la sharika lah, la hawla wa la quwwata illa billah...", english: 'There is no deity except Allah alone. We worship none but Him, and to Him belong blessing, bounty, and beautiful praise.', urdu: 'اللہ کے سوا کوئی معبود نہیں۔ ہم اسی کی عبادت کرتے ہیں، نعمت، فضل اور اچھی تعریف اسی کے لیے ہے۔', repeat: 1, reference: 'Sahih Muslim' },
    { id: 's_dua_adhkar_4', arabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.', transliteration: "Allahumma a'inni ala dhikrika wa shukrika wa husni ibadatik.", english: 'O Allah, help me remember You, thank You, and worship You well.', urdu: 'اے اللہ! اپنے ذکر، شکر اور اچھی عبادت پر میری مدد فرما۔', repeat: 1, reference: 'Sunan Abi Dawud and Sunan an-Nasa’i' },
    { id: 's_dua_adhkar_5', arabic: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْبُخْلِ، وَأَعُوذُ بِكَ مِنَ الْجُبْنِ، وَأَعُوذُ بِكَ مِنْ أَنْ أُرَدَّ إِلَى أَرْذَلِ الْعُمُرِ، وَأَعُوذُ بِكَ مِنْ فِتْنَةِ الدُّنْيَا وَعَذَابِ الْقَبْرِ.', transliteration: "Allahumma inni a'udhu bika minal-bukhli wal-jubn, wa an uradda ila ardhali al-umur, wa fitnatid-dunya wa adhabil-qabr.", english: 'O Allah, I seek refuge in You from miserliness, cowardice, helpless old age, the trial of this world, and the punishment of the grave.', urdu: 'اے اللہ! میں بخل، بزدلی، ذلت والی عمر، دنیا کے فتنے اور قبر کے عذاب سے تیری پناہ مانگتا ہوں۔', repeat: 1, reference: 'Sahih al-Bukhari' },
    { id: 's_three_quls_after_salah', arabic: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ. قُلْ هُوَ اللَّهُ أَحَدٌ...\nقُلْ أَعُوذُ بِرَبِّ الْفَلَقِ...\nقُلْ أَعُوذُ بِرَبِّ النَّاسِ...', transliteration: 'Recite the three Quls after Salah (1x).', english: 'Recite Surah Al-Ikhlas, Al-Falaq, and An-Nas after Salah.', urdu: 'نماز کے بعد سورۃ الاخلاص، الفلق اور الناس پڑھیں۔', repeat: 1, reference: 'Jami at-Tirmidhi' },
    { id: 's_fajr_maghrib_tahlil', arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ يُحْيِي وَيُمِيتُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.', transliteration: "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamd, yuhyi wa yumit, wa Huwa ala kulli shay'in qadir.", english: 'There is no deity except Allah alone. To Him belongs sovereignty and praise. He gives life and causes death, and He is over all things capable.', urdu: 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے۔ اسی کے لیے بادشاہی اور حمد ہے، وہ زندگی اور موت دیتا ہے۔', repeat: 1, reference: 'Jami at-Tirmidhi' },
    { id: 's_fajr_maghrib_fire', arabic: 'اللَّهُمَّ أَجِرْنِي مِنَ النَّارِ.', transliteration: "Allahumma ajirni minan-nar.", english: 'O Allah, save me from the Fire.', urdu: 'اے اللہ! مجھے آگ سے بچا لے۔', repeat: 1, reference: 'Sunan Abi Dawud' },
    { id: 's_after_fajr_knowledge', arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا.', transliteration: "Allahumma inni as'aluka ilman nafi'an, wa rizqan tayyiban, wa amalan mutaqabbalan.", english: 'O Allah, I ask You for beneficial knowledge, good provision, and accepted deeds.', urdu: 'اے اللہ! میں تجھ سے نفع دینے والا علم، پاکیزہ رزق اور قبول ہونے والے عمل کا سوال کرتا ہوں۔', repeat: 1, reference: 'Sunan Ibn Majah' },
    { id: 's_after_witr', arabic: 'سُبْحَانَ الْمَلِكِ الْقُدُّوسِ.', transliteration: "Subhanal-Malikil-Quddus.", english: 'Glory is to the Sovereign, the Most Holy.', urdu: 'پاک ہے بادشاہ، نہایت پاک ذات۔', repeat: 1, reference: 'Sunan Abi Dawud' }
];
azkarCollections.after_salah.items = [...azkarCollections.after_salah.items, ...afterSalahAdditions.filter((addition) => !azkarCollections.after_salah.items.some((item) => item.id === addition.id))];
