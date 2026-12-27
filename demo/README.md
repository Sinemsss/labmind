# LabMind demo

`index.html` dosyasına çift tıklayın. İnternet, kurulum ya da sunucu gerekmez.

## Sunum akışı (yaklaşık 5 dakika)

1. **Canlı asistan (2 dk).** Sınıftan biri 3–4 soru çözsün. Asistan ilk üç cevapta seviyeyi "orta" kabul eder.
   Her kuralı hızlıca göstermek için "Geçmiş cevaplar" menüsünden örnek bir öğrenci seçin.
   Güvenlik uyarısını göstermek için lazer kesici sorusunda ilk adımı bilerek yanlış seçin.
2. **Soar ve ACT-R (2 dk).** "Sonraki tur" ile dört turu ilerletin. Soar'da "Tıkandı" yazısının "Kural çalıştı"ya
   dönüşmesini, ACT-R'da turuncu çubuğun eşiği geçip uzamasını gösterin.
3. **Sonuçlar (1 dk).** Düşük ve yüksek seviyeyi karşılaştırın, sonra gerçek öğrenci grafiğine geçin.

Ekrana sığmazsa F11 ile tam ekran yapın ya da Ctrl ve - ile küçültün.

## Demo ile proje arasındaki farklar

- Canlı bölümde hız eşiği 2 sn yerine 8 sn'dir, çünkü insan soruyu okur. Ekrandan değiştirilebilir.
- Demo, 40 sorudan Türkçeye çevrilmiş 10 tanesini kullanır.
- "Geçmiş cevaplar" menüsündeki öğrenciler uydurma örneklerdir.
- İkinci bölüm seçilmiş bir örnekle açılır. "Rastgele öğrenci" ile başka öğrenciler gösterilebilir.
- Üçüncü bölümdeki sayılar `results/` klasöründen gelir.

## Geliştirme

`index.html` üretilen bir dosyadır. Değişiklikleri `src/` içinde yapıp yeniden oluşturun:

```
python demo/src/build_demo.py
python demo/src/test_parity.py    # tarayıcı kodunu Python modelleriyle karşılaştırır (Node.js gerekir)
```
