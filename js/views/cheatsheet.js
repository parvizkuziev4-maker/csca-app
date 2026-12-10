// Экран «Шпаргалка»: главные формулы по 13 темам из schedule.json. Всё офлайн, без внешних библиотек.
// Элемент ['#', 'Заголовок'] — подзаголовок внутри темы. Части формулы, разделённые «;  », переносятся целиком.

// Дробь «в столбик»
const f = (a, b) => `<span class="frac"><span>${a}</span><span>${b}</span></span>`;
// Корень
const r = (x) => `√<span class="ov">${x}</span>`;

const SECTIONS = [
  {
    id: 'sets',
    title: 'Множества',
    items: [
      ['Принадлежность и подмножество', 'x ∈ A — x элемент A;  A ⊆ B — каждый элемент A лежит в B;  ∅ ⊆ A для любого A'],
      ['Объединение и пересечение', 'A ∪ B = {x | x ∈ A или x ∈ B};  A ∩ B = {x | x ∈ A и x ∈ B}'],
      ['Дополнение (U — всё множество)', '∁<sub>U</sub>A = {x ∈ U | x ∉ A};  A ∪ ∁<sub>U</sub>A = U;  A ∩ ∁<sub>U</sub>A = ∅'],
      ['Законы де Моргана', '∁(A ∪ B) = ∁A ∩ ∁B;  ∁(A ∩ B) = ∁A ∪ ∁B'],
      ['Число подмножеств (в A n элементов)', 'всех 2<sup>n</sup>;  собственных 2<sup>n</sup> − 1;  непустых собственных 2<sup>n</sup> − 2'],
      ['Число элементов объединения', '|A ∪ B| = |A| + |B| − |A ∩ B|'],
      ['Интервалы на прямой', '[a; b]: a ≤ x ≤ b;  (a; b): a < x < b;  [a; b): a ≤ x < b;  [a; +∞): x ≥ a;  (−∞; b): x < b'],
      ['Числовые множества', 'ℕ — натуральные,  ℤ — целые,  ℚ — рациональные,  ℝ — действительные;  ℕ ⊆ ℤ ⊆ ℚ ⊆ ℝ'],
    ],
  },
  {
    id: 'ineq',
    title: 'Неравенства',
    items: [
      ['Квадратное ax² + bx + c > 0, a > 0, корни x<sub>1</sub> < x<sub>2</sub>', '> 0: x < x<sub>1</sub> или x > x<sub>2</sub>;  < 0: x<sub>1</sub> < x < x<sub>2</sub>;  если D < 0 — выражение > 0 при всех x'],
      ['Метод интервалов', 'отметить корни на прямой;  справа знак «+» (если старший коэффициент > 0);  при переходе через простой корень знак меняется'],
      ['Дробные', f('f', 'g') + ' > 0 ⇔ f·g > 0;  ' + f('f', 'g') + ' ≥ 0 ⇔ f·g ≥ 0 и g ≠ 0'],
      ['Показательные', 'a<sup>f</sup> > a<sup>g</sup>: при a > 1 ⇔ f > g;  при 0 < a < 1 ⇔ f < g'],
      ['Логарифмические', 'log<sub>a</sub>f > log<sub>a</sub>g: при a > 1 ⇔ f > g > 0;  при 0 < a < 1 ⇔ 0 < f < g'],
      ['С модулем (a > 0)', '|x| < a ⇔ −a < x < a;  |x| > a ⇔ x < −a или x > a'],
      ['Среднее арифметическое и геометрическое', f('a + b', '2') + ' ≥ ' + r('ab') + ' (a, b ≥ 0),  равенство при a = b;  a + ' + f('1', 'a') + ' ≥ 2 при a > 0'],
    ],
  },
  {
    id: 'func',
    title: 'Функции',
    items: [
      ['Область определения', r('f') + ': f ≥ 0;  ' + f('1', 'g') + ': g ≠ 0;  log<sub>a</sub>f: f > 0;  tg x: x ≠ ' + f('π', '2') + ' + πk'],
      ['Чётность (область симметрична относительно 0)', 'чётная: f(−x) = f(x), график симметричен относительно оси Oy;  нечётная: f(−x) = −f(x), симметричен относительно начала координат'],
      ['Нечётная функция в нуле', 'если нечётная f определена в 0, то f(0) = 0'],
      ['Возрастание / убывание', 'возрастает: x<sub>1</sub> < x<sub>2</sub> ⇒ f(x<sub>1</sub>) < f(x<sub>2</sub>);  убывает: x<sub>1</sub> < x<sub>2</sub> ⇒ f(x<sub>1</sub>) > f(x<sub>2</sub>)'],
      ['Обратная функция', 'из y = f(x) выразить x, затем поменять x и y;  D(f<sup>−1</sup>) = E(f);  графики симметричны относительно y = x'],
      ['#', 'Квадратичная функция'],
      ['Корни ax² + bx + c = 0', 'D = b² − 4ac;  x<sub>1,2</sub> = ' + f('−b ± ' + r('D'), '2a')],
      ['Теорема Виета', 'x<sub>1</sub> + x<sub>2</sub> = −' + f('b', 'a') + ';  x<sub>1</sub>·x<sub>2</sub> = ' + f('c', 'a')],
      ['Вершина параболы y = ax² + bx + c', 'x<sub>0</sub> = −' + f('b', '2a') + ';  y<sub>0</sub> = −' + f('D', '4a') + ';  при a > 0 область значений [y<sub>0</sub>; +∞)'],
      ['Формулы сокращённого умножения', '(a ± b)² = a² ± 2ab + b²;  a² − b² = (a − b)(a + b);  a³ ± b³ = (a ± b)(a² ∓ ab + b²);  (a ± b)³ = a³ ± 3a²b + 3ab² ± b³'],
    ],
  },
  {
    id: 'explog',
    title: 'Степени и логарифмы',
    items: [
      ['Свойства степеней', 'a<sup>m</sup>·a<sup>n</sup> = a<sup>m+n</sup>;  ' + f('a<sup>m</sup>', 'a<sup>n</sup>') + ' = a<sup>m−n</sup>;  (a<sup>m</sup>)<sup>n</sup> = a<sup>mn</sup>;  (ab)<sup>n</sup> = a<sup>n</sup>b<sup>n</sup>'],
      ['Нулевая, отрицательная, дробная', 'a<sup>0</sup> = 1;  a<sup>−n</sup> = ' + f('1', 'a<sup>n</sup>') + ';  a<sup>m/n</sup> = <sup>n</sup>' + r('a<sup>m</sup>')],
      ['Показательная функция y = a<sup>x</sup>', 'a > 1 — возрастает;  0 < a < 1 — убывает;  проходит через (0; 1);  область значений (0; +∞)'],
      ['Определение логарифма (a > 0, a ≠ 1, b > 0)', 'log<sub>a</sub>b = c ⇔ a<sup>c</sup> = b;  a<sup>log<sub>a</sub>b</sup> = b;  log<sub>a</sub>1 = 0;  log<sub>a</sub>a = 1'],
      ['Произведение и частное', 'log<sub>a</sub>(bc) = log<sub>a</sub>b + log<sub>a</sub>c;  log<sub>a</sub>' + f('b', 'c') + ' = log<sub>a</sub>b − log<sub>a</sub>c'],
      ['Степень', 'log<sub>a</sub>b<sup>p</sup> = p·log<sub>a</sub>b;  log<sub>a<sup>k</sup></sub>b = ' + f('1', 'k') + 'log<sub>a</sub>b'],
      ['Переход к новому основанию', 'log<sub>a</sub>b = ' + f('log<sub>c</sub>b', 'log<sub>c</sub>a') + ';  log<sub>a</sub>b = ' + f('1', 'log<sub>b</sub>a')],
      ['Логарифмическая функция y = log<sub>a</sub>x', 'область определения (0; +∞);  проходит через (1; 0);  a > 1 — возрастает;  0 < a < 1 — убывает'],
      ['Обозначения', 'lg x = log<sub>10</sub>x;  ln x = log<sub>e</sub>x,  e ≈ 2,718'],
    ],
  },
  {
    id: 'trig',
    title: 'Тригонометрия',
    table: {
      head: ['α', '0', 'π/6 (30°)', 'π/4 (45°)', 'π/3 (60°)', 'π/2 (90°)', 'π (180°)', '3π/2 (270°)'],
      rows: [
        ['sin', '0', '1/2', '√2/2', '√3/2', '1', '0', '−1'],
        ['cos', '1', '√3/2', '√2/2', '1/2', '0', '−1', '0'],
        ['tg', '0', '√3/3', '1', '√3', '—', '0', '—'],
        ['ctg', '—', '√3', '1', '√3/3', '0', '—', '0'],
      ],
    },
    items: [
      ['Основные тождества', 'sin²α + cos²α = 1;  tg α = ' + f('sin α', 'cos α') + ';  tg α·ctg α = 1;  1 + tg²α = ' + f('1', 'cos²α')],
      ['Чётность', 'sin(−α) = −sin α;  cos(−α) = cos α;  tg(−α) = −tg α'],
      ['#', 'Формулы приведения'],
      ['Правило', 'для π/2 ± α и 3π/2 ± α функция меняется (sin ↔ cos, tg ↔ ctg);  для π ± α и 2π − α — не меняется;  знак — как у исходной функции в этой четверти (α считаем острым)'],
      ['π/2 − α  и  π/2 + α', 'sin(π/2 − α) = cos α;  cos(π/2 − α) = sin α;  sin(π/2 + α) = cos α;  cos(π/2 + α) = −sin α'],
      ['π − α  и  π + α', 'sin(π − α) = sin α;  cos(π − α) = −cos α;  sin(π + α) = −sin α;  cos(π + α) = −cos α;  tg(π ± α) = ±tg α'],
      ['3π/2 ± α  и  2π − α', 'sin(3π/2 ± α) = −cos α;  cos(3π/2 − α) = −sin α;  cos(3π/2 + α) = sin α;  sin(2π − α) = −sin α;  cos(2π − α) = cos α'],
      ['#', 'Двойной и половинный угол'],
      ['Двойной угол', 'sin 2α = 2 sin α cos α;  cos 2α = cos²α − sin²α;  cos 2α = 2cos²α − 1;  cos 2α = 1 − 2sin²α;  tg 2α = ' + f('2 tg α', '1 − tg²α')],
      ['Понижение степени', 'sin²α = ' + f('1 − cos 2α', '2') + ';  cos²α = ' + f('1 + cos 2α', '2')],
      ['Половинный угол', 'sin²' + f('α', '2') + ' = ' + f('1 − cos α', '2') + ';  cos²' + f('α', '2') + ' = ' + f('1 + cos α', '2') + ';  tg' + f('α', '2') + ' = ' + f('sin α', '1 + cos α') + ' = ' + f('1 − cos α', 'sin α')],
      ['#', 'Формулы суммы'],
      ['Синус и косинус суммы', 'sin(α ± β) = sin α cos β ± cos α sin β;  cos(α ± β) = cos α cos β ∓ sin α sin β'],
      ['Тангенс суммы', 'tg(α ± β) = ' + f('tg α ± tg β', '1 ∓ tg α tg β')],
      ['Сумма в произведение', 'sin α + sin β = 2 sin' + f('α + β', '2') + 'cos' + f('α − β', '2') + ';  cos α + cos β = 2 cos' + f('α + β', '2') + 'cos' + f('α − β', '2') + ';  cos α − cos β = −2 sin' + f('α + β', '2') + 'sin' + f('α − β', '2')],
      ['Вспомогательный угол', 'a sin x + b cos x = ' + r('a² + b²') + '·sin(x + φ),  где cos φ = ' + f('a', r('a² + b²')) + ', sin φ = ' + f('b', r('a² + b²'))],
      ['#', 'Период, графики, уравнения'],
      ['Период', 'y = A sin(ωx + φ), y = A cos(ωx + φ): T = ' + f('2π', '|ω|') + ', значения от −|A| до |A|;  y = tg(ωx + φ): T = ' + f('π', '|ω|')],
      ['Простейшие уравнения (n ∈ ℤ)', 'sin x = a: x = (−1)<sup>n</sup>arcsin a + πn;  cos x = a: x = ±arccos a + 2πn;  tg x = a: x = arctg a + πn'],
      ['Треугольник', f('a', 'sin A') + ' = ' + f('b', 'sin B') + ' = 2R;  c² = a² + b² − 2ab cos C;  S = ½ab sin C'],
    ],
  },
  {
    id: 'seq',
    title: 'Прогрессии',
    items: [
      ['Арифметическая', 'a<sub>n</sub> = a<sub>1</sub> + (n − 1)d;  S<sub>n</sub> = ' + f('(a<sub>1</sub> + a<sub>n</sub>)·n', '2') + ' = ' + f('(2a<sub>1</sub> + (n − 1)d)·n', '2')],
      ['Арифметическая: свойства', 'a<sub>n</sub> = ' + f('a<sub>n−1</sub> + a<sub>n+1</sub>', '2') + ';  m + n = p + q ⇒ a<sub>m</sub> + a<sub>n</sub> = a<sub>p</sub> + a<sub>q</sub>'],
      ['Геометрическая', 'b<sub>n</sub> = b<sub>1</sub>q<sup>n−1</sup>;  S<sub>n</sub> = ' + f('b<sub>1</sub>(q<sup>n</sup> − 1)', 'q − 1') + ' (q ≠ 1);  при q = 1: S<sub>n</sub> = nb<sub>1</sub>'],
      ['Бесконечно убывающая (|q| < 1)', 'S = ' + f('b<sub>1</sub>', '1 − q')],
      ['Геометрическая: свойства', 'b<sub>n</sub>² = b<sub>n−1</sub>·b<sub>n+1</sub>;  m + n = p + q ⇒ b<sub>m</sub>b<sub>n</sub> = b<sub>p</sub>b<sub>q</sub>'],
      ['Рекуррентные формулы', 'арифметическая: a<sub>n+1</sub> = a<sub>n</sub> + d;  геометрическая: b<sub>n+1</sub> = b<sub>n</sub>·q'],
      ['Из S<sub>n</sub> в a<sub>n</sub>', 'a<sub>1</sub> = S<sub>1</sub>;  a<sub>n</sub> = S<sub>n</sub> − S<sub>n−1</sub> при n ≥ 2'],
    ],
  },
  {
    id: 'deriv',
    title: 'Производные',
    items: [
      ['Таблица', "C′ = 0;  (x<sup>n</sup>)′ = nx<sup>n−1</sup>;  (" + r('x') + ")′ = " + f('1', '2' + r('x')) + ";  (e<sup>x</sup>)′ = e<sup>x</sup>;  (a<sup>x</sup>)′ = a<sup>x</sup>ln a"],
      ['Логарифмы', '(ln x)′ = ' + f('1', 'x') + ';  (log<sub>a</sub>x)′ = ' + f('1', 'x ln a')],
      ['Тригонометрия', '(sin x)′ = cos x;  (cos x)′ = −sin x;  (tg x)′ = ' + f('1', 'cos²x') + ';  (ctg x)′ = −' + f('1', 'sin²x')],
      ['Правила', "(u ± v)′ = u′ ± v′;  (Cu)′ = Cu′;  (uv)′ = u′v + uv′;  (" + f('u', 'v') + ")′ = " + f("u′v − uv′", 'v²')],
      ['Сложная функция', "(f(g(x)))′ = f′(g(x))·g′(x)"],
      ['Касательная в точке x<sub>0</sub>', "y = f(x<sub>0</sub>) + f′(x<sub>0</sub>)(x − x<sub>0</sub>);  угловой коэффициент k = f′(x<sub>0</sub>) = tg α"],
      ['Возрастание и убывание', "f′(x) > 0 — функция возрастает;  f′(x) < 0 — убывает"],
      ['Максимум и минимум', "f′(x<sub>0</sub>) = 0 и знак f′ меняется с + на − ⇒ максимум;  с − на + ⇒ минимум"],
      ['Наибольшее / наименьшее на [a; b]', 'сравнить значения f в точках, где f′ = 0, и на концах a, b'],
    ],
  },
  {
    id: 'lines',
    title: 'Прямые и окружности',
    items: [
      ['Наклон и угол', 'k = ' + f('y<sub>2</sub> − y<sub>1</sub>', 'x<sub>2</sub> − x<sub>1</sub>') + ' = tg α;  y − y<sub>0</sub> = k(x − x<sub>0</sub>);  для Ax + By + C = 0: k = −' + f('A', 'B')],
      ['Параллельные и перпендикулярные', 'k<sub>1</sub> = k<sub>2</sub> — параллельны;  k<sub>1</sub>·k<sub>2</sub> = −1 — перпендикулярны'],
      ['Пересечение прямых', 'решить систему из двух уравнений прямых'],
      ['Расстояние между точками', 'd = ' + r('(x<sub>2</sub> − x<sub>1</sub>)² + (y<sub>2</sub> − y<sub>1</sub>)²')],
      ['Расстояние от точки до прямой Ax + By + C = 0', 'd = ' + f('|Ax<sub>0</sub> + By<sub>0</sub> + C|', r('A² + B²'))],
      ['Между параллельными Ax + By + C<sub>1</sub> = 0 и Ax + By + C<sub>2</sub> = 0', 'd = ' + f('|C<sub>1</sub> − C<sub>2</sub>|', r('A² + B²'))],
      ['Уравнение окружности', '(x − a)² + (y − b)² = R²,  центр (a; b)'],
      ['Общий вид', 'x² + y² + Dx + Ey + F = 0: центр (−' + f('D', '2') + '; −' + f('E', '2') + '),  R = ' + f(r('D² + E² − 4F'), '2')],
      ['Прямая и окружность (d — расстояние от центра до прямой)', 'd < R — две точки;  d = R — касается;  d > R — нет общих точек;  хорда = 2' + r('R² − d²')],
      ['Касательная к x² + y² = R² в точке (x<sub>0</sub>; y<sub>0</sub>)', 'x<sub>0</sub>x + y<sub>0</sub>y = R²'],
    ],
  },
  {
    id: 'conics',
    title: 'Эллипс, гипербола, парабола',
    items: [
      ['Эллипс', f('x²', 'a²') + ' + ' + f('y²', 'b²') + ' = 1,  a > b > 0;  c² = a² − b²'],
      ['Эллипс: фокусы, e, директрисы', 'F(±c; 0);  e = ' + f('c', 'a') + ' < 1;  директрисы x = ±' + f('a²', 'c') + ';  |MF<sub>1</sub>| + |MF<sub>2</sub>| = 2a'],
      ['Эллипс: прочее', 'вершины (±a; 0), (0; ±b);  площадь πab'],
      ['Гипербола', f('x²', 'a²') + ' − ' + f('y²', 'b²') + ' = 1;  c² = a² + b²'],
      ['Гипербола: фокусы, e, директрисы', 'F(±c; 0);  e = ' + f('c', 'a') + ' > 1;  директрисы x = ±' + f('a²', 'c') + ';  ||MF<sub>1</sub>| − |MF<sub>2</sub>|| = 2a'],
      ['Гипербола: асимптоты', 'y = ±' + f('b', 'a') + 'x;  для ' + f('y²', 'a²') + ' − ' + f('x²', 'b²') + ' = 1: y = ±' + f('a', 'b') + 'x, фокусы (0; ±c)'],
      ['Парабола y² = 2px (p > 0)', 'фокус F(' + f('p', '2') + '; 0);  директриса x = −' + f('p', '2') + ';  e = 1;  |MF| = x<sub>0</sub> + ' + f('p', '2')],
      ['Парабола x² = 2py (p > 0)', 'фокус F(0; ' + f('p', '2') + ');  директриса y = −' + f('p', '2') + ';  |MF| = y<sub>0</sub> + ' + f('p', '2')],
      ['Парабола y = ax²', 'это x² = ' + f('1', 'a') + 'y:  фокус (0; ' + f('1', '4a') + '),  директриса y = −' + f('1', '4a')],
    ],
  },
  {
    id: 'vect',
    title: 'Векторы',
    items: [
      ['Сложение и вычитание', 'a ± b = (x<sub>1</sub> ± x<sub>2</sub>; y<sub>1</sub> ± y<sub>2</sub>);  λa = (λx; λy);  AB = (x<sub>B</sub> − x<sub>A</sub>; y<sub>B</sub> − y<sub>A</sub>)'],
      ['Длина', '|a| = ' + r('x² + y²') + ';  в пространстве |a| = ' + r('x² + y² + z²')],
      ['Скалярное произведение', 'a·b = |a||b| cos θ = x<sub>1</sub>x<sub>2</sub> + y<sub>1</sub>y<sub>2</sub> (+ z<sub>1</sub>z<sub>2</sub>)'],
      ['Угол между векторами', 'cos θ = ' + f('a·b', '|a|·|b|')],
      ['Перпендикулярность', 'a ⊥ b ⇔ a·b = 0'],
      ['Коллинеарность', 'a ∥ b ⇔ b = λa ⇔ x<sub>1</sub>y<sub>2</sub> − x<sub>2</sub>y<sub>1</sub> = 0'],
      ['Середина отрезка', 'M = (' + f('x<sub>1</sub> + x<sub>2</sub>', '2') + '; ' + f('y<sub>1</sub> + y<sub>2</sub>', '2') + ')'],
      ['Полезное', '|a|² = a·a;  |a ± b|² = |a|² ± 2a·b + |b|²;  проекция a на b = ' + f('a·b', '|b|')],
    ],
  },
  {
    id: 'complex',
    title: 'Комплексные числа',
    items: [
      ['Вид', 'z = a + bi,  i² = −1;  Re z = a,  Im z = b'],
      ['Степени i', 'i<sup>4k</sup> = 1;  i<sup>4k+1</sup> = i;  i<sup>4k+2</sup> = −1;  i<sup>4k+3</sup> = −i'],
      ['Умножение', '(a + bi)(c + di) = (ac − bd) + (ad + bc)i'],
      ['Деление через сопряжённое', f('a + bi', 'c + di') + ' = ' + f('(a + bi)(c − di)', 'c² + d²') + ' = ' + f('(ac + bd) + (bc − ad)i', 'c² + d²')],
      ['Модуль и сопряжённое', '|z| = ' + r('a² + b²') + ';  z̄ = a − bi;  z·z̄ = |z|²;  |z<sub>1</sub>z<sub>2</sub>| = |z<sub>1</sub>|·|z<sub>2</sub>|'],
      ['Корни z³ = 1', 'z = 1;  z = −' + f('1', '2') + ' ± ' + f(r('3'), '2') + 'i'],
      ['Свойства ω = −' + f('1', '2') + ' + ' + f(r('3'), '2') + 'i', 'ω³ = 1;  ω² + ω + 1 = 0;  ω² = ω̄'],
      ['Тригонометрическая форма', 'z = r(cos φ + i sin φ),  r = |z|;  z<sup>n</sup> = r<sup>n</sup>(cos nφ + i sin nφ)'],
      ['Полезное', '(1 + i)² = 2i;  (1 − i)² = −2i;  ' + f('1 + i', '1 − i') + ' = i'],
    ],
  },
  {
    id: 'solid',
    title: 'Объёмные фигуры',
    items: [
      ['Куб и прямоугольный параллелепипед', 'V = a³;  V = abc;  S = 2(ab + bc + ac);  диагональ d² = a² + b² + c²'],
      ['Призма', 'V = S<sub>осн</sub>·h'],
      ['Цилиндр', 'V = πR²h;  S<sub>бок</sub> = 2πRh;  S<sub>полн</sub> = 2πR(R + h)'],
      ['Пирамида', 'V = ' + f('1', '3') + 'S<sub>осн</sub>·h'],
      ['Конус (l — образующая)', 'V = ' + f('1', '3') + 'πR²h;  S<sub>бок</sub> = πRl;  S<sub>полн</sub> = πR(R + l);  l² = R² + h²'],
      ['Шар', 'V = ' + f('4', '3') + 'πR³;  S = 4πR²'],
      ['Усечённые', 'конус: V = ' + f('1', '3') + 'πh(R² + Rr + r²);  пирамида: V = ' + f('1', '3') + 'h(S<sub>1</sub> + ' + r('S<sub>1</sub>S<sub>2</sub>') + ' + S<sub>2</sub>)'],
      ['#', 'Координаты в пространстве'],
      ['Расстояние', 'd = ' + r('(x<sub>2</sub> − x<sub>1</sub>)² + (y<sub>2</sub> − y<sub>1</sub>)² + (z<sub>2</sub> − z<sub>1</sub>)²')],
      ['Середина отрезка', 'M = (' + f('x<sub>1</sub> + x<sub>2</sub>', '2') + '; ' + f('y<sub>1</sub> + y<sub>2</sub>', '2') + '; ' + f('z<sub>1</sub> + z<sub>2</sub>', '2') + ')'],
      ['Векторы', 'a·b = x<sub>1</sub>x<sub>2</sub> + y<sub>1</sub>y<sub>2</sub> + z<sub>1</sub>z<sub>2</sub>;  cos θ = ' + f('a·b', '|a|·|b|')],
    ],
  },
  {
    id: 'prob',
    title: 'Вероятность и статистика',
    items: [
      ['Классическая вероятность', 'P(A) = ' + f('m', 'n') + ',  m — благоприятные исходы, n — все;  0 ≤ P(A) ≤ 1'],
      ['Обратное событие', 'P(Ā) = 1 − P(A)'],
      ['Сумма и произведение', 'P(A ∪ B) = P(A) + P(B) − P(AB);  независимые: P(AB) = P(A)·P(B);  P(A|B) = ' + f('P(AB)', 'P(B)')],
      ['Комбинаторика', 'P<sub>n</sub> = n!;  A<sub>n</sub><sup>k</sup> = ' + f('n!', '(n − k)!') + ';  C<sub>n</sub><sup>k</sup> = ' + f('n!', 'k!(n − k)!') + ';  C<sub>n</sub><sup>k</sup> = C<sub>n</sub><sup>n−k</sup>'],
      ['Схема Бернулли', 'P<sub>n</sub>(k) = C<sub>n</sub><sup>k</sup>p<sup>k</sup>(1 − p)<sup>n−k</sup>;  E X = np;  D X = np(1 − p)'],
      ['Среднее', 'x̄ = ' + f('x<sub>1</sub> + x<sub>2</sub> + … + x<sub>n</sub>', 'n')],
      ['Дисперсия и стандартное отклонение', 's² = ' + f('1', 'n') + '[(x<sub>1</sub> − x̄)² + … + (x<sub>n</sub> − x̄)²];  s² = (среднее квадратов) − x̄²;  σ = ' + r('s²')],
      ['Медиана', 'середина упорядоченного ряда;  при чётном n — среднее двух средних чисел'],
      ['Мат. ожидание', 'E X = Σ x<sub>i</sub>p<sub>i</sub>;  E(aX + b) = aE X + b;  D(aX + b) = a²D X'],
      ['Нормальное распределение N(μ, σ²)', 'кривая симметрична относительно x = μ;  P(X < μ) = 0,5'],
      ['Правило 68–95–99,7', 'P(μ − σ < X < μ + σ) ≈ 0,6827;  P(μ − 2σ < X < μ + 2σ) ≈ 0,9545;  P(μ − 3σ < X < μ + 3σ) ≈ 0,9973'],
    ],
  },
];

function itemHtml([name, formula]) {
  if (name === '#') return `<div class="fm-h">${formula}</div>`;
  const list = formula.split(';  ');
  const parts = list.map((part, i) => `<span class="part">${part}${i < list.length - 1 ? ';' : ''}</span>`).join(' ');
  return `<div class="fm"><dt>${name}</dt><dd>${parts}</dd></div>`;
}

export default function cheatsheet(el, ctx, params = {}) {
  // #cheatsheet?topic=conics — раскрыть раздел этой темы (id разделов = id тем из schedule.json)
  const target = params.topic ? SECTIONS.findIndex((s) => s.id === params.topic) : -1;
  const openIdx = target === -1 ? 0 : target;
  el.innerHTML = `
    <input class="search" type="search" id="cs-search" placeholder="Поиск: синус, эллипс, логарифм…" aria-label="Поиск по формулам">
    ${SECTIONS.map((s, i) => `
      <details class="card cs ${i === target ? 'flash' : ''}" ${i === openIdx ? 'open' : ''} data-i="${i}">
        <summary><span class="topic-num">${i + 1}</span><span class="topic-name">${s.title}</span></summary>
        ${s.table ? `<div class="table-wrap"><table class="tbl trig">
          <thead><tr>${s.table.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
          <tbody>${s.table.rows.map((row) => `<tr>${row.map((c, j) => j ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('')}</tbody>
        </table></div>` : ''}
        <dl class="formulas">${s.items.map(itemHtml).join('')}</dl>
      </details>`).join('')}`;

  el.querySelector('#cs-search').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    el.querySelectorAll('details.cs').forEach((d) => {
      const inTitle = d.querySelector('summary').textContent.toLowerCase().includes(q);
      let any = false;
      d.querySelectorAll('.fm').forEach((fm) => {
        const hit = !q || inTitle || fm.textContent.toLowerCase().includes(q);
        fm.hidden = !hit;
        any = any || hit;
      });
      d.querySelectorAll('.fm-h').forEach((h) => { h.hidden = !!q && !inTitle; });
      d.hidden = !any;
      if (q) d.open = any;
    });
  });

  if (target !== -1) requestAnimationFrame(() => el.querySelector(`details[data-i="${target}"]`)?.scrollIntoView({ block: 'start' }));
}
