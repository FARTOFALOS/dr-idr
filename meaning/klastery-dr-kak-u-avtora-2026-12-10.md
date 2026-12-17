# «Кластеры DR»: как у автора и как у нас (10.12.2026)

Вопрос оператора 10.12: откуда в скрипте «Кластеры DR» полосы ODR и ADR, если у автора, по его памяти, только
регулярная сессия; на истории полосы «берутся откуда-то не оттуда». Нужно понять, что у автора, по 3–4 разным кускам
видео, и перенести это к нам. Цвет не меняем.

## Коротко

1. **Сессии.** Автор прямо, словами и подписью на графике, относит к previous DR levels уровень aftermarket-сессии
   (ADR): видео от 06.07.2026 и от 22.11.2025, разбор ниже. Про ODR есть одна прямая фраза (2024) и один кадр-схема
   (06.07.2026), где полосы идут от ADR, ODR и RDR одного дня. Против этого есть прямая фраза автора из эфира
   21.12.2022: на его графике «only the RDR levels». Нигде автор не говорит, как именно его индикатор кластеров
   выбирает сессии. Это видно только по кадрам.
2. **Форма полосы совпадает:** от IDR high до DR high и от DR low до IDR low, отдельно для каждой сессии.
3. **Главное расхождение в протяжке.** У автора полоса идёт **только вправо**. Начинается она на кадрах с индикатором
   в конце своей сессии (RDR 16:00, ADR 02:00), а на кадре-схеме 06.07.2026 от начала своего DR-часа. У нас
   включено «тянуть через весь график (влево и вправо)». Поэтому на истории каждая полоса видна и **до** сессии,
   которая её создала. Это и выглядит как «полосы взялись откуда-то не оттуда».
4. **Глубина совпадает:** у автора «не меньше 3 недель», у индикатора задаётся число сессий назад. У нас 15 торговых
   дней каждой сессии, то есть те же 3 недели.
5. **Цвет:** у автора голубой, у нас фиолетовый rgba(126,87,194,0.14). Оставляем как есть, по слову оператора.

## Доказательства по сессиям: что сказано, что видно, что выведено

Поиск шёл по всем 156 транскрипциям канала M7DR (trans/M7DR_all_transcripts.txt). Таймкоды цитат вычислены по месту
в тексте и проверены кадром, точность около ±10 с. Цитаты даны дословно, по-английски.

**ADR, сказано прямо.**

- «Reading the Algorithm's Footprints», 06.07.2026, ≈5:08 (youtube.com/watch?v=7UhJjuafb6E):
  «A previous DR level which is from Thursday, June 11th of the after market session low.»
  На кадре 5:12 подпись автора «Aftermarket DR Session Low 11th June 2026» и голубая полоса этого уровня вправо.
  На этом же кадре-схеме полосы идут от DR-часа ADR (19:30), ODR (03:00) и RDR (09:30) одного дня.
  Что третья и вторая пачки полос от ODR и RDR, я вывел по оси времени: автор их не подписал.

![](img/klastery-avtor-2026-12-10/7UhJjuafb6E_309.png)

- «The 3 Data Points Behind Every High-Probability Trade… Revealed», 22.11.2025, ≈6:40
  (youtube.com/watch?v=Q5seh5ABOSg): «…aligned with the previous DR level from the aftermarket DR session…».
  На кадре 6:40 подпись автора «Previous DR Level (from the Aftermarket Session)» на бирюзовой полосе.

![](img/klastery-avtor-2026-12-10/Q5seh5ABOSg_398.png)

**ADR, видно на кадрах с индикатором, сессию определил я.** На кадрах 1 и 2 ниже («The Data Edge…» 2:37 и
«Reading the Algorithm's Footprints» 2:37) полосы стоят ровно на DR high / IDR high и IDR low / DR low
aftermarket-сессии и начинаются в 02:00, на её конце. Автор эти полосы не подписывает. Что они от ADR, я вывел по
совпадению цен и времени начала.

**ODR.**

- Прямо сказано: «Forex vs Futures: The Strategy Every Forex Trader Needs to Know!», ≈5:40
  (youtube.com/watch?v=tAx-lXJt4l0): «…taps into the previous Dr session level from the previous day's overnight
  Dr session…». На кадре в этот момент полосы есть, но от какой они сессии, на кадре не подписано.
- Видно: кадр-схема 06.07.2026 выше, полосы от DR-часа 03:00. Это мой вывод по оси времени.
- Слабое: «Metals CRASH! Silver Warned Gold's Collapse», 19.09.2025, ≈7:25: «…previous DR levels which in this case
  are only the ODR high». Но это ODR того же дня, а не прошлых дней.

**Против: «только RDR», сказано прямо.**

- Эфир «DR | IDR | LIVE backtesting and chill», 21.12.2022, 1:30:26–1:31:03 (youtube.com/watch?v=cCKyP7QUm9o&t=5420s). Вопрос
  из чата: «How long do you keep the DR levels on your chart?» Ответ автора: «I have my DR levels um over here only
  the RDR levels … that's how my chart looks always». На кадре в этот момент полос прошлых уровней не видно, там
  только индикатор DR/IDR V2.6.
- Эфир «TOP SECRET TRADING STRATEGY BACKTESTING», 18.12.2022 (youtube.com/watch?v=ZhOruqHWrVE), ≈0:12:25:
  «This is just the RDR levels». По контексту это уровни на графике в момент разбора, а не правило кластеров.

![](img/klastery-avtor-2026-12-10/cCKyP7QUm9o_5680.png)

**Итог по сессиям.** В 2022 году автор держал на графике только уровни RDR, это его прямые слова. В видео 2025–2026
годов, где появились «darker shaded areas» и правило «3 недели назад», он прямо называет уровни aftermarket-сессии
previous DR levels и подписывает их на графике. Про ODR прямая фраза одна, из 2024 года, плюс одна схема. Прямой
фразы «индикатор кластеров берёт все три сессии» нет нигде. Поэтому «только RDR» опровергается для ADR, но только
по видео 2025–2026 годов. Для ODR доказательство слабее.

## Почему у нас были ODR и ADR

04.12 оператор решил «прошлые DR/IDR полосы, как у M7DR» (meaning/07, запись 04.12). Набор «ADR, ODR и RDR, две
полосы IDR→DR, 15 торговых дней» выбрал исполнитель, это не слова оператора. По кадрам ниже этот выбор в части сессий
для ADR оказался ближе к автору 2025–2026 годов, чем «только RDR». Протяжка «влево и вправо» у автора не встречается.

## Кадры автора (5 видео, 7 кадров)

Время кадра указано от начала видео. Красный пунктир и подписи добавлены мной.

**1. «The Data Edge Almost No Trader Uses», 2:37** (youtube.com/watch?v=My_yJfguN9I). Нефть, 03:00 утра.
Полоса прошлой RDR начинается ровно в 16:00, на конце сессии. Полосы ADR (DR high 97.20 / IDR high 97.15 и
IDR low 96.55 / DR low 96.52) начинаются ровно в 02:00, на конце aftermarket-сессии. Левее своих сессий этих полос нет.
Автор подписал сессию как «Aftermarket DR Session 07:30 PM – 02:00 AM».

![](img/klastery-avtor-2026-12-10/My_yJfguN9I_156.png)

**2. «Reading the Algorithm's Footprints», 2:36** (youtube.com/watch?v=7UhJjuafb6E). Золото.
Та же картина: полосы от прошлой RDR начинаются в её конце (16:00), полосы от ADR начинаются в её конце (02:00).
В этом же видео около 5:15 автор называет ближайший барьер так: previous DR level, «Thursday, June 11th of the after
market session low». Это прямое подтверждение, что уровни ADR входят в его previous DR levels.

![](img/klastery-avtor-2026-12-10/7UhJjuafb6E_156.png)

**3. «Do This Every Morning Before You Trade», 4:16** (youtube.com/watch?v=GMG02VI2lRs). NQ.
Подписи автора «Prev. days RDR DR High» и «Prev. days RDR IDR High»: полоса между ними начинается в 16:00, после
конца RDR, и идёт вправо. Более старые полосы идут от левого края, потому что их сессии старше видимого участка.
Тёмные места подписаны «Darker Shaded Area»: это места, где полосы разных дней перекрываются.

![](img/klastery-avtor-2026-12-10/GMG02VI2lRs_256.png)

**4. «The Nasdaq Setup That Holds 89% of the Time», 3:09** (youtube.com/watch?v=rOSWBtapz-Q). NQ, крупно.
Полос очень много («A lot of DR levels. At first, it looks overwhelming»). Это согласуется с тем, что в стопке
несколько сессий в день, а не одна RDR.

![](img/klastery-avtor-2026-12-10/rOSWBtapz-Q_186.png)

**5. «Reading the Algorithm's Footprints», 5:20.** Момент открытия RDR в 9:30. Полосы сверху тянутся вправо
через весь экран. Ниже цены, куда ушла сессия, полос нет.

![](img/klastery-avtor-2026-12-10/7UhJjuafb6E_318.png)

**6. «Old DR Levels & How To Use Them Efficiently», 3:45** (youtube.com/watch?v=2aMVGHUq55Y). Старое видео, золото.
Здесь полосы нарисованы вручную, бирюзовые прямоугольники с подписью «PREVIOUS DR SESSION LEVELS». Это ещё не
индикатор, поэтому для правил протяжки этот кадр не используем.

![](img/klastery-avtor-2026-12-10/2aMVGHUq55Y_222.png)

## Как у нас и как было бы по правилу автора

ES, M5 с TradingView, последние три дня, наши 15 дней ADR+ODR+RDR, цвет как сейчас. Сверху нынешняя протяжка влево и
вправо. Снизу та же стопка, но каждая полоса начинается в конце своей сессии (RDR 16:00, ADR 02:00, ODR 08:30).
Видно, что сверху полосы 08.12 и 09.12 стоят и на 07.12, раньше, чем они появились. Снизу их там нет.
Тонкая зелёная игла 09.12 около 16:15 вниз до ~7137 пришла из данных TradingView, к полосам она отношения не имеет.

![](img/klastery-avtor-2026-12-10/nashi-vs-avtor-es.png)

## Расхождения и что предлагаю изменить

| | У автора | У нас сейчас | Предлагаю |
|---|---|---|---|
| Сессии | ADR прямо; ODR одна фраза и схема; в 2022 «только RDR» | ADR, ODR, RDR | решает оператор |
| Форма полосы | IDR→DR сверху и снизу | так же | без изменений |
| Начало полосы | конец своей сессии на кадрах с индикатором (16:00, 02:00); начало DR-часа на кадре-схеме | вся ширина графика | решает оператор |
| Протяжка | только вправо | влево и вправо | только вправо |
| Глубина | «не меньше 3 недель», число сессий назад | 15 торговых дней каждой сессии | без изменений |
| Тёмные места | перекрытие полос | так же (полупрозрачность) | без изменений |
| Цвет | голубой | фиолетовый 0.14 | без изменений, по слову оператора |

Чтобы сделать «как у автора», нужно (дополнено после проверки 10.12: какие сессии брать и откуда начинать полосу,
решает оператор; ниже вариант по кадрам с индикатором):

1. В TradingView скрипте «Кластеры DR» (tv-sd10/clusters/dr-clusters.pine) начинать прямоугольник не с 09:30 / 03:00 /
   19:30, а с конца сессии: RDR 16:00, ODR 08:30, ADR 02:00 следующего дня. Протяжка только вправо. Сейчас
   переключатель «Тянуть через весь график» выключенным даёт протяжку вправо, но от **начала** сессии, а не от конца.
   Поэтому одной галочки мало, нужна правка скрипта.
2. Свою сессию полоса показывает только после конца этой сессии (у автора на кадрах так). Сегодняшние законченные
   сессии остаются видны.
3. На 23.5 глаз «Кластеры DR» рисует по тем же правилам: полоса от конца сессии вправо, а не на всю ширину.

Открыто: показывает ли индикатор автора полосу сессии ещё во время самой сессии (после первого часа). На кадрах
этого момента нет. Предлагаю не показывать, пока сессия не закончилась, как на кадрах 1–3.

TradingView и 23.5 пока не менялись. Правка скрипта ждёт решения оператора.

## Ещё 16 моментов автора (10.12, по просьбе оператора проверить самому)

Это не те две ссылки, что уже были. Ссылка открывает видео примерно за 5 секунд до фразы. Время вычислено по месту
слов в транскрипции, кадр снят в эту секунду. Ошибка до ±10 с.

**Какие сессии**

1. «Through The Eyes Of A DR Trader | EP.01», 17.01.2026, 4:22 — https://www.youtube.com/watch?v=UFiSrphmsck&t=258s
   «highlight old DR session levels from DR high to IDR high and from DR low to IDR low, extending them into the
   current session. In this case, you'll notice overnight session levels aligning with the current range.»
   На экране слайд с тем же текстом и стрелками EXTEND от DR high к IDR high и от IDR low к DR low.
   ![](img/klastery-avtor-2026-12-10/UFiSrphmsck_267.png)
2. «Small Details, Big Impact: DR Range Contraction Model Breakdown on BTC», 13.12.2024, 5:09 —
   https://www.youtube.com/watch?v=qSJrL0rD8Xg&t=316s
   «highlight previous Dr session levels … in this case we have one from the previous day's odr and another from
   the previous days RDR». На экране подписи «Previous Days Overnight DR Session», «Previous Days Regular DR Session»
   и красная полоса «Previous Days RDR Highs».
   ![](img/klastery-avtor-2026-12-10/qSJrL0rD8Xg_313.png)
3. «You Can't Deny That Market Algorithms Love DR Levels…», 27.10.2024, 3:06 —
   https://www.youtube.com/watch?v=s_VI7Rq7mi4&t=184s
   «we have the previous days RDR High and the previous overnight Dr session lows which I've highlighted here».
   На экране одна бирюзовая полоса с подписью «Previous Days RDR + ODR Low».
   ![](img/klastery-avtor-2026-12-10/s_VI7Rq7mi4_191.png)
4. «Old DR Levels & How To Use Them Efficiently», 12.12.2025, 1:10 — https://www.youtube.com/watch?v=2aMVGHUq55Y&t=63s
   «The red rectangles are the levels from 3 weeks earlier. The yellow one is the Monday's regular DR session highs.
   And obviously, we have the aftermarket DR session highs». На экране красные прямоугольники «DR Session levels
   from earlier weeks» и жёлтый «Monday's Regular DR Session».
   ![](img/klastery-avtor-2026-12-10/2aMVGHUq55Y_74.png)
5. «Can You Trade Crypto 24/7 With The DR/IDR Basics?!», 07.12.2024, 5:24 — https://www.youtube.com/watch?v=YT2Iv-b4FSg&t=326s
   «we have two previous DR levels, one from the previous week and another from the previous day's regular DR
   session». На экране подписаны прошлая регулярная, aftermarket- и overnight-сессии.
6. «Forex vs Futures», 21.12.2024, 5:42 — https://www.youtube.com/watch?v=tAx-lXJt4l0&t=343s
   «…taps into the previous Dr session level from the previous day's overnight Dr session». На экране бирюзовые
   полосы у подписи «Overnight DR Session».
7. Против: эфир «DR | IDR | LIVE backtesting and chill», 21.12.2022, 1:31:41 —
   https://www.youtube.com/watch?v=cCKyP7QUm9o&t=5496s
   «all what you have to do is draw your RDR levels every RDR session … and you put it till 8:30 before the next one».
   На экране его график 2022 года без полос прошлых уровней.
8. «Transition Time Windows in DR/IDR Intraday Cycles | Ep.03», 03.02.2026, 4:25 —
   https://www.youtube.com/watch?v=AmAwkBpcv5E&t=262s
   «go left and highlight previous DR session levels inside that range. Extend them all the way to the current trading
   day … Lastly, don't forget to highlight today's ADR and ODR session levels». На экране много бирюзовых полос
   между «High of the Day so far» и «Low of the Day so far»; каждая начинается у своей сессии и идёт вправо.
   ![](img/klastery-avtor-2026-12-10/AmAwkBpcv5E_270.png)

**Глубина, группы по неделям, отключение**

9. «The Structural Shift Before 9:30 AM Inside a Bullish Morning | Ep.05», 21.02.2026, 1:02 —
   https://www.youtube.com/watch?v=Ahi_DVIVNN8&t=61s
   «If multiple weeks align inside that range, reduce it to a maximum of three weeks back. Organize them inside
   TradingView using drawing groups like week one prior, week two prior, week three prior.» На экране зоны
   «Week 3 / Week 2 / Week 1 Prior DR Levels» и папки в Object Tree с глазками: «Week 3 Prior DR Levels»,
   «Week 1 Prior DR Levels», «Current Week DR Levels».
   ![](img/klastery-avtor-2026-12-10/Ahi_DVIVNN8_66.png)
10. Там же, 4:03 — https://www.youtube.com/watch?v=Ahi_DVIVNN8&t=241s
    «Multiple prior DR levels stack in that area … The overlapping rectangles darken the zone. The darker it gets, the
    more DR levels stack.» На экране полоса «IDR High of the previous days Regular DR Session».
    ![](img/klastery-avtor-2026-12-10/Ahi_DVIVNN8_247.png)
11. «The Data Edge Almost No Trader Uses», 17.09.2026, 2:09 — https://www.youtube.com/watch?v=My_yJfguN9I&t=122s
    «Do it manually or use an indicator that does the work. Set it to a number of sessions back». На экране полосы и
    баннер M7 Academy.
12. «The Confirmation Most Traders Should Avoid», 17.03.2026, 1:27 — https://www.youtube.com/watch?v=PXTJrcRPFT8&t=81s
    «I'm going to use an indicator to toggle on and off DR levels from the past 3 weeks». На экране рабочий диапазон и
    недельный гэп; полос в эту секунду не видно.
13. «Do This Every Morning Before You Trade», 27.08.2026, 4:09 — https://www.youtube.com/watch?v=GMG02VI2lRs&t=247s
    «By highlighting the previous DR session levels, going back at least 3 weeks. The darker an area gets, the more
    previous DR levels overlap there». На экране синие полосы, «Prev. days RDR DR High / IDR High».

**Как рисовать: только вправо**

14. «Monster Trades: How to Catch, Trail & Never Leave Early Again!», 25.03.2026, 2:06 —
    https://www.youtube.com/watch?v=8RKujaIq4Hw&t=130s
    «extend your DR levels to the right. Simply use the rectangle tool and hit extend right.» На экране окно настроек
    прямоугольника TradingView: «Extend right» отмечено, «Extend left» не отмечено.
    ![](img/klastery-avtor-2026-12-10/8RKujaIq4Hw_131.png)
15. «This Hidden Barrier At Session Opens Happens More Than You Think!», 13.09.2025, 7:25 —
    https://www.youtube.com/watch?v=w-H2JpiTsDE&t=442s
    «Since there are like 10 over each other, you can use one rectangle that covers all of them and toggle on or off
    each one separately if needed.» На экране один большой бирюзовый прямоугольник поверх стопки уровней.
16. «The Nasdaq Setup That Holds 89% of the Time», 24.09.2026, 6:02 — https://www.youtube.com/watch?v=rOSWBtapz-Q&t=353s
    «Let me put rectangles from the darker clustered areas out to the right of price for visibility.» На экране
    прямоугольники «darker shaded area» справа от цены.

**Что это меняет в выводе.** ODR теперь подтверждён прямо: пункты 1, 2, 3 и 6, в пункте 3 полоса подписана
«Previous Days RDR + ODR Low». Форма полосы IDR→DR сказана и нарисована прямо (пункт 1). Правило «не больше 3 недель,
по группам неделя 1/2/3 с отключением» прямо (пункт 9). Протяжка только вправо показана прямо (пункты 8 и 14).
Против по-прежнему только эфир 2022 года (пункт 7). Пункт 8 отделяет прошлые уровни от уровней ADR/ODR текущего дня:
те выделяются отдельно.

**Поправка времени (10.12, по субтитрам YouTube).** Таймкоды выше я сначала вычислил по месту слов в тексте. Для
длинного эфира 2022 года это дало ошибку в 4 минуты. Точное время по субтитрам YouTube: вопрос «how long do you keep
the DR levels on your chart?» звучит в 1:30:26, ответ «only the RDR levels» в 1:30:50, «that's how my chart looks
always» в 1:31:03, «draw your RDR levels every RDR session … till 8:30» в 1:31:41. Ссылки выше исправлены так, чтобы
видео начиналось за 5 секунд до фразы. Время фраз по субтитрам: UFiSrphmsck 4:23, qSJrL0rD8Xg 5:21, s_VI7Rq7mi4 3:09,
2aMVGHUq55Y 1:08, YT2Iv-b4FSg 5:31, tAx-lXJt4l0 5:48, AmAwkBpcv5E 4:27, Ahi_DVIVNN8 1:06 и 4:06, My_yJfguN9I 2:07,
PXTJrcRPFT8 1:26, GMG02VI2lRs 4:12, 8RKujaIq4Hw 2:15, w-H2JpiTsDE 7:27, rOSWBtapz-Q 5:58, Q5seh5ABOSg 6:46,
7UhJjuafb6E 5:11.
