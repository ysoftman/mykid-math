import type { Difficulty, Problem } from '../../types/math';
import {
  copula,
  gcd,
  josa,
  lcm,
  pickOne,
  randomInt,
  randomNumerator,
  type Step,
  since,
  steps,
} from '../mathHelpers';
import { KID_CALL } from '../profile';

// part/total as a percent: the denominator is brought to 100, after 약분 where one step cannot do it
function percentLines(part: number, total: number): string {
  const percent = (part * 100) / total;
  const last = `${percent}/100 = ${percent}%`;
  if (total === 100) return `분모가 100이니까 분자가 바로 백분율이에요.\n${part}/100 = ${percent}%`;
  const times = (den: number) =>
    `분모 ${den}에 ${josa(100 / den, '을')} 곱하면 100이 돼요. 분자에도 ${josa(100 / den, '을')} 곱해요.`;
  if (100 % total === 0) return `${times(total)}\n${part}/${total} = ${last}`;
  if (total % 100 === 0) {
    const k = total / 100;
    return `분모가 100이 되도록 분모와 분자를 ${josa(k, '으로')} 나누어요.\n${total} ÷ ${k} = 100, ${part} ÷ ${k} = ${percent}\n${part}/${total} = ${last}`;
  }
  const g = gcd(part, total);
  const reduced = `${part / g}/${total / g}`;
  return `먼저 약분해요. ${part}/${total} = ${reduced}\n${times(total / g)}\n${reduced} = ${last}`;
}

export function generateRatioProblem(difficulty: Difficulty): Problem {
  const type = pickOne([
    'percentage',
    'proportion_equation',
    'proportional_distribution',
    'unit_price',
    'discount',
    'ratio_as_fraction',
    'ratio_as_decimal',
    'ratio_reading',
    'ratio_property',
    'speed',
    'simplest_ratio',
    'proportion_word',
    'concentration',
    'percent_of_number',
    'ratio_to_percent',
    'percent_remaining',
    'times_compare',
    'compared_amount',
    'population_density',
    'distribution_total',
  ]);
  const id = `rat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  if (type === 'discount') {
    const price = randomInt(2, 10) * 1000;
    const rate = pickOne(difficulty === 'easy' ? [10, 20, 50] : [10, 15, 20, 25, 30, 40, 50]);
    const discount = (price * rate) / 100;
    const sale = price - discount;

    if (difficulty === 'hard') {
      // The sale price is given and the rate is asked for
      return {
        id,
        topicId: 'ratios',
        subtopic: '할인율',
        difficulty,
        context: '할인 쇼핑',
        question: `정가가 ${price}원인 장난감을 ${sale}원에 할인하여 팔고 있습니다. 이 장난감의 할인율은 몇 %인가요?`,
        hint: `할인율은 정가에 대한 할인 금액의 비율이에요. 먼저 얼마를 깎아 주었는지 구해 보세요.`,
        answerType: 'number',
        correctAnswer: rate,
        explanations: steps(
          [
            '할인 금액 구하기',
            `정가에서 판매 가격을 빼면 깎아 준 돈이에요.\n${price} - ${sale} = ${discount}원`,
          ],
          [
            '비율 구하기',
            `할인율은 정가에 대한 할인 금액의 비율이에요.\n정가 ${price}원이 기준량이라서 비율은 ${discount}/${price}${copula(`${discount}/${price}`)}.`,
          ],
          ['백분율로 나타내기', `${percentLines(discount, price)}\n할인율은 ${rate}%예요.`],
        ),
      };
    }

    // The discount in the order that is easiest in the head: a half, a half of a half, or tenths
    const tenth = price / 10;
    const discountLines =
      rate === 50
        ? `50%는 전체의 절반이에요.\n${price} ÷ 2 = ${discount}원`
        : rate === 25
          ? `50%는 절반인 ${price / 2}원이에요.\n25%는 그 절반이라서 ${price / 2} ÷ 2 = ${discount}원`
          : rate === 10
            ? `10%는 전체를 10으로 나눈 것 중 하나예요.\n${price} ÷ 10 = ${discount}원`
            : rate === 15
              ? `10%는 ${price} ÷ 10 = ${tenth}원, 5%는 그 절반인 ${tenth / 2}원이에요.\n15%는 ${tenth} + ${tenth / 2} = ${discount}원`
              : `10%는 ${price} ÷ 10 = ${tenth}원이에요.\n${rate}%는 10%의 ${rate / 10}배라서 ${tenth} × ${rate / 10} = ${discount}원`;

    return {
      id,
      topicId: 'ratios',
      subtopic: '할인율',
      difficulty,
      context: '할인 쇼핑',
      question: `${KID_CALL}가 갖고 싶은 ${price}원짜리 장난감을 ${rate}% 할인하여 팔고 있습니다. 할인된 가격은 얼마인가요?`,
      hint: `${rate}% 할인은 정가의 ${rate}/100만큼 값을 깎아 준다는 뜻이에요. 깎아 주는 돈을 먼저 구해 보세요.`,
      answerType: 'number',
      correctAnswer: sale,
      explanations: steps(
        [
          '할인의 뜻 알아보기',
          `${rate}% 할인은 정가 ${price}원의 ${rate}%만큼 값을 깎아 준다는 뜻이에요.`,
        ],
        ['할인 금액 구하기', discountLines],
        [
          '할인된 가격 구하기',
          `정가에서 할인 금액을 빼요.\n${price} - ${discount} = ${sale}, 할인된 가격은 ${sale}원이에요.`,
        ],
      ),
    };
  }

  if (type === 'ratio_as_fraction') {
    const max = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : 15;
    const sb = randomInt(3, max);
    let sa = randomInt(1, sb - 1);
    while (gcd(sa, sb) !== 1) sa = randomInt(1, sb - 1);
    // m >= 2 so there is always something to reduce; m is then the gcd of the two terms
    const m = difficulty === 'easy' ? randomInt(2, 3) : randomInt(2, 6);

    return {
      id,
      topicId: 'ratios',
      subtopic: '비율을 분수로',
      difficulty,
      question: `비 ${sa * m} : ${sb * m}의 비율을 기약분수로 나타내세요.`,
      hint: `비 ○ : △의 비율은 ○ ÷ △예요. 분수로 나타낸 다음 약분해 보세요.`,
      answerType: 'fraction',
      correctAnswer: { num: sa, den: sb },
      explanations: steps(
        [
          '기준량과 비교하는 양 찾기',
          `비 ${sa * m} : ${sb * m}에서 기호 : 의 오른쪽 ${josa(sb * m, '이')} 기준량이에요.\n왼쪽 ${josa(sa * m, '은')} 비교하는 양이에요.`,
        ],
        [
          '비율을 분수로 쓰기',
          `비율은 (비교하는 양) ÷ (기준량)이에요.\n${sa * m} ÷ ${sb * m} = ${sa * m}/${sb * m}`,
        ],
        [
          '약분하기',
          `분자와 분모를 최대공약수 ${josa(m, '으로')} 나누어요.\n${sa * m}/${sb * m} = ${sa}/${sb}\n비율은 ${sa}/${sb}${copula(`${sa}/${sb}`)}.`,
        ],
      ),
    };
  }

  if (type === 'ratio_as_decimal') {
    // Denominators that divide 10 or 100, so the decimal has at most two places
    const den = pickOne(
      difficulty === 'easy'
        ? [2, 4, 5, 10]
        : difficulty === 'medium'
          ? [4, 5, 10, 20, 25]
          : [20, 25, 50],
    );
    const num = randomNumerator(den);
    const scale = 10 % den === 0 ? 10 : 100;
    const scaled = num * (scale / den);
    const value = scaled / scale;
    const batting = difficulty !== 'easy' && den >= 10 && Math.random() < 0.5;

    return {
      id,
      topicId: 'ratios',
      subtopic: '비율을 소수로',
      difficulty,
      question: batting
        ? `${KID_CALL}가 야구 경기에서 ${den}타수 중 안타를 ${num}개 쳤습니다. 전체 타수에 대한 안타 수의 비율(타율)을 소수로 나타내세요.`
        : `비 ${num} : ${den}의 비율을 소수로 나타내세요.`,
      hint: batting
        ? `타수가 기준량, 안타 수가 비교하는 양이에요. 분수로 나타낸 다음 분모를 10이나 100으로 만들어 보세요.`
        : `비율은 (비교하는 양) ÷ (기준량)이에요. 분수로 나타낸 다음 분모를 10이나 100으로 만들어 보세요.`,
      answerType: 'number',
      correctAnswer: value,
      explanations: steps(
        [
          '비율을 분수로 나타내기',
          `${
            batting
              ? `전체 타수 ${josa(den, '이')} 기준량, 안타 수 ${josa(num, '이')} 비교하는 양이에요.`
              : `비 ${num} : ${den}에서 뒤의 ${josa(den, '이')} 기준량이에요.`
          }\n비율은 ${num} ÷ ${den} = ${num}/${den}`,
        ],
        scale !== den && [
          `분모를 ${josa(scale, '으로')} 만들기`,
          `분모 ${den}에 ${josa(scale / den, '을')} 곱하면 ${josa(scale, '이')} 돼요. 분자에도 ${josa(scale / den, '을')} 곱해요.\n${num}/${den} = ${scaled}/${scale}`,
        ],
        ['소수로 나타내기', `${josa(`${scaled}/${scale}`, '은')} 소수로 ${value}${copula(value)}.`],
      ),
    };
  }

  if (type === 'ratio_reading') {
    let a = randomInt(1, 9);
    let b = randomInt(2, 9);
    while (a === b) {
      a = randomInt(1, 9);
      b = randomInt(2, 9);
    }
    // The textbook reads a : b four ways; the two with '에 대한' name the base explicitly
    const read =
      difficulty === 'easy'
        ? pickOne([`${a} 대 ${b}`, `${josa(a, '과')} ${b}의 비`])
        : difficulty === 'medium'
          ? `${b}에 대한 ${a}의 비`
          : `${a}의 ${b}에 대한 비`;
    const eul = josa(read, '을').slice(read.length);
    const blankFirst = Math.random() < 0.5;
    const answer = blankFirst ? a : b;
    const found = `□에 알맞은 수는 ${answer}${copula(answer)}.`;

    return {
      id,
      topicId: 'ratios',
      subtopic: '비로 나타내기',
      difficulty,
      question: `'${read}'${eul} 비로 나타내면 ${blankFirst ? '□' : a} : ${blankFirst ? b : '□'}입니다. □에 알맞은 수를 구하세요.`,
      hint:
        difficulty === 'easy'
          ? `'○ 대 △'와 '○와 △의 비'는 읽은 순서 그대로 ○ : △로 써요.`
          : `'△에 대한'이라고 하면 △가 기준량이에요. 기준량은 기호 : 의 오른쪽에 써요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations:
        difficulty === 'easy'
          ? steps(
              ['읽는 방법 떠올리기', `비 ○ : △는 '○ 대 △' 또는 '○와 △의 비'라고 읽어요.`],
              [
                '비로 나타내기',
                `'${read}'${eul} 읽은 순서 그대로 쓰면 ${a} : ${b}${copula(b)}.\n${found}`,
              ],
            )
          : steps(
              ['기준량 찾기', `'${b}에 대한'이라고 했으니까 ${josa(b, '이')} 기준량이에요.`],
              [
                '비교하는 양 찾기',
                `기준량과 비교하려는 수는 ${a}${copula(a)}. ${josa(a, '이')} 비교하는 양이에요.`,
              ],
              [
                '비로 나타내기',
                `(비교하는 양) : (기준량)으로 쓰면 ${a} : ${b}${copula(b)}.\n${found}`,
              ],
            ),
    };
  }

  if (type === 'ratio_property') {
    // Hard keeps 1 out of the first term, since 1 × k makes the multiplier obvious
    const aMin = difficulty === 'hard' ? 2 : 1;
    let a = randomInt(aMin, 9);
    let b = randomInt(2, 9);
    while (a === b || gcd(a, b) !== 1) {
      a = randomInt(aMin, 9);
      b = randomInt(2, 9);
    }
    const k = randomInt(2, 9);
    const blankFirst = Math.random() < 0.5;
    const shown = (x: number, y: number) =>
      `${blankFirst ? '□' : x} : ${blankFirst ? y : '□'}입니다. □에 알맞은 수를 구하세요.`;
    let question: string;
    let answer: number;
    let work: Step[];
    // The ratio that comes out, with the number that goes in the blank
    const found = (x: number, y: number) =>
      `비율이 같은 비는 ${x} : ${y}${copula(y)}.\n□에 알맞은 수는 ${answer}${copula(answer)}.`;
    if (difficulty === 'easy') {
      question = `비 ${a} : ${b}의 전항과 후항에 ${josa(k, '을')} 곱하면 ${shown(a * k, b * k)}`;
      answer = blankFirst ? a * k : b * k;
      work = [
        ['비의 성질 떠올리기', '전항과 후항에 0이 아닌 같은 수를 곱해도 비율은 같아요.'],
        [`전항과 후항에 ${k} 곱하기`, `전항: ${a} × ${k} = ${a * k}\n후항: ${b} × ${k} = ${b * k}`],
        ['□에 알맞은 수 찾기', `${a} : ${josa(b, '과')} ${found(a * k, b * k)}`],
      ];
    } else if (difficulty === 'medium') {
      question = `비 ${a * k} : ${b * k}의 전항과 후항을 ${josa(k, '으로')} 나누면 ${shown(a, b)}`;
      answer = blankFirst ? a : b;
      work = [
        ['비의 성질 떠올리기', '전항과 후항을 0이 아닌 같은 수로 나누어도 비율은 같아요.'],
        [
          `전항과 후항을 ${josa(k, '으로')} 나누기`,
          `전항: ${a * k} ÷ ${k} = ${a}\n후항: ${b * k} ÷ ${k} = ${b}`,
        ],
        ['□에 알맞은 수 찾기', `${a * k} : ${josa(b * k, '과')} ${found(a, b)}`],
      ];
    } else {
      // One term of the equal ratio is given, so the multiplier has to be found first
      const [from, to, other] = blankFirst ? [b, b * k, a] : [a, a * k, b];
      const [given, asked] = blankFirst ? ['후항', '전항'] : ['전항', '후항'];
      question = blankFirst
        ? `${a} : ${josa(b, '과')} 비율이 같은 비 중에서 후항이 ${b * k}인 비는 □ : ${b * k}입니다. □에 알맞은 수를 구하세요.`
        : `${a} : ${josa(b, '과')} 비율이 같은 비 중에서 전항이 ${a * k}인 비는 ${a * k} : □입니다. □에 알맞은 수를 구하세요.`;
      answer = blankFirst ? a * k : b * k;
      work = [
        [
          '몇 배인지 알아보기',
          `${given} ${josa(from, '이')} ${josa(to, '이')} 되었어요.\n${to} ÷ ${from} = ${k}, ${k}배가 되었어요.`,
        ],
        [
          `${asked}에도 같은 수 곱하기`,
          `비율이 같으려면 ${asked} ${other}에도 ${josa(k, '을')} 곱해야 해요.\n${other} × ${k} = ${other * k}`,
        ],
        ['□에 알맞은 수 찾기', `${a} : ${josa(b, '과')} ${found(a * k, b * k)}`],
      ];
    }

    return {
      id,
      topicId: 'ratios',
      subtopic: '비의 성질',
      difficulty,
      question,
      hint: `비 ○ : △에서 ○는 전항, △는 후항이에요. 전항과 후항에 0이 아닌 같은 수를 곱하거나 나누어도 비율은 같아요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(...work),
    };
  }

  if (type === 'simplest_ratio') {
    // Easy shows natural numbers, medium tenths, hard fractions; all become the natural-number ratio `whole` first
    let shown: [string, string];
    let whole: [number, number];
    let toWhole = '';
    if (difficulty === 'hard') {
      const b = randomInt(2, 9);
      let d = randomInt(2, 9);
      while (d === b) d = randomInt(2, 9);
      const a = randomNumerator(b);
      const c = randomNumerator(d);
      const l = lcm(b, d);
      whole = [a * (l / b), c * (l / d)];
      shown = [`${a}/${b}`, `${c}/${d}`];
      toWhole = `분모 ${josa(b, '과')} ${d}의 최소공배수는 ${l}${copula(l)}. 전항과 후항에 ${josa(l, '을')} 곱해요.\n${shown[0]} × ${l} = ${whole[0]}, ${shown[1]} × ${l} = ${whole[1]}`;
    } else {
      let x = randomInt(1, 9);
      let y = randomInt(2, 9);
      while (x === y || gcd(x, y) !== 1) {
        x = randomInt(1, 9);
        y = randomInt(2, 9);
      }
      let k = randomInt(difficulty === 'easy' ? 2 : 1, 9);
      // Medium shows tenths, so neither term may be a whole number
      while (difficulty === 'medium' && ((x * k) % 10 === 0 || (y * k) % 10 === 0)) {
        k = randomInt(1, 9);
      }
      whole = [x * k, y * k];
      const scale = difficulty === 'easy' ? 1 : 10;
      shown = [`${(x * k) / scale}`, `${(y * k) / scale}`];
      if (difficulty === 'medium') {
        toWhole = `소수 한 자리 수라서 전항과 후항에 10을 곱해요.\n${shown[0]} × 10 = ${whole[0]}, ${shown[1]} × 10 = ${whole[1]}`;
      }
    }
    const g = gcd(whole[0], whole[1]);
    const p = whole[0] / g;
    const q = whole[1] / g;
    const blankFirst = Math.random() < 0.5;
    const answer = blankFirst ? p : q;
    const divide: Step =
      g > 1
        ? [
            '최대공약수로 나누기',
            `${josa(whole[0], '과')} ${whole[1]}의 최대공약수는 ${g}${copula(g)}. 전항과 후항을 ${josa(g, '으로')} 나누어요.\n${whole[0]} ÷ ${g} = ${p}, ${whole[1]} ÷ ${g} = ${q}`,
          ]
        : [
            '더 나눌 수 있는지 살펴보기',
            `${josa(whole[0], '과')} ${josa(whole[1], '은')} 1 말고는 공약수가 없어요. 더 간단하게 만들 수 없어요.`,
          ];

    return {
      id,
      topicId: 'ratios',
      subtopic: '간단한 자연수의 비',
      difficulty,
      question: `${shown[0]} : ${josa(shown[1], '을')} 가장 간단한 자연수의 비로 나타내면 ${blankFirst ? '□' : p} : ${blankFirst ? q : '□'}입니다. □에 알맞은 수를 구하세요.`,
      hint:
        difficulty === 'easy'
          ? `전항과 후항을 두 수의 공약수로 나누어도 비율은 같아요. 더 나눌 수 없을 때까지 나누어 보세요.`
          : difficulty === 'medium'
            ? `소수의 비는 전항과 후항에 10을 곱해 자연수의 비로 먼저 바꾸어요. 그다음 두 수의 최대공약수로 나누어요.`
            : `분수의 비는 전항과 후항에 두 분모의 공배수를 곱해 자연수의 비로 먼저 바꾸어요. 그다음 두 수의 최대공약수로 나누어요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(toWhole !== '' && ['자연수의 비로 만들기', toWhole], divide, [
        '가장 간단한 자연수의 비 쓰기',
        `가장 간단한 자연수의 비는 ${p} : ${q}${copula(q)}.\n□에 알맞은 수는 ${answer}${copula(answer)}.`,
      ]),
    };
  }

  if (type === 'proportion_word') {
    // Hard sometimes gives the second quantity and asks for the first: a : b = □ : known
    const reversed = difficulty === 'hard' && Math.random() < 0.5;
    // Both products of the finished 비례식, which holds the answer in one of them
    const check = (outer: [number, number], inner: [number, number]): Step => [
      '비례식의 성질로 확인하기',
      `외항의 곱: ${outer[0]} × ${outer[1]} = ${outer[0] * outer[1]}\n내항의 곱: ${inner[0]} × ${inner[1]} = ${inner[0] * inner[1]}\n두 곱이 같으니까 맞게 구했어요.`,
    ];

    if (Math.random() < 0.5) {
      // a cookies need b grams of flour, so c cookies need c × (grams per cookie)
      const a = randomInt(2, difficulty === 'easy' ? 4 : 6);
      const perCookie = randomInt(1, 4) * 5;
      let c = randomInt(2, 10);
      while (c === a) c = randomInt(2, 10);
      const b = a * perCookie;
      const flour = c * perCookie;

      return {
        id,
        topicId: 'ratios',
        subtopic: '비례식 활용',
        difficulty,
        question: reversed
          ? `쿠키 ${a}개를 만드는 데 밀가루 ${b}g이 필요합니다. 같은 비율로 밀가루 ${flour}g을 모두 사용하면 쿠키를 몇 개 만들 수 있나요?`
          : `쿠키 ${a}개를 만드는 데 밀가루 ${b}g이 필요합니다. 같은 비율로 쿠키 ${c}개를 만들려면 밀가루는 몇 g 필요한가요?`,
        hint: `구하려는 양을 □로 놓고, (쿠키 수) : (밀가루 양)이 같아지도록 비례식을 세워 보세요.`,
        answerType: 'number',
        correctAnswer: reversed ? c : flour,
        explanations: steps(
          [
            '비례식 세우기',
            `(쿠키 수) : (밀가루 양)으로 비례식을 세워요.\n${a} : ${b} = ${reversed ? `□ : ${flour}` : `${c} : □`}`,
          ],
          [
            '쿠키 1개에 드는 밀가루 구하기',
            `${a} : ${b}의 전항과 후항을 ${josa(a, '으로')} 나누면 1 : ${perCookie}${copula(perCookie)}.\n쿠키 1개에 밀가루가 ${perCookie}g 들어요.`,
          ],
          reversed
            ? [
                '쿠키 수 구하기',
                `밀가루 ${flour}g을 ${perCookie}g씩 나누어요.\n${flour} ÷ ${perCookie} = ${c}, 쿠키를 ${c}개 만들 수 있어요.`,
              ]
            : [
                '밀가루 양 구하기',
                `쿠키 ${c}개에는 ${perCookie}g의 ${c}배가 필요해요.\n${perCookie} × ${c} = ${flour}, 밀가루는 ${flour}g 필요해요.`,
              ],
          check([a, flour], [b, c]),
        ),
      };
    }

    let a = randomInt(1, difficulty === 'easy' ? 4 : 9);
    let b = randomInt(2, difficulty === 'easy' ? 5 : 9);
    while (a === b || gcd(a, b) !== 1) {
      a = randomInt(1, difficulty === 'easy' ? 4 : 9);
      b = randomInt(2, difficulty === 'easy' ? 5 : 9);
    }
    const m = randomInt(2, difficulty === 'easy' ? 5 : difficulty === 'medium' ? 10 : 20);
    const [red, yellow] = [a * m, b * m];
    const [given, term, amount, asked, other, answer] = reversed
      ? ['노란', b, yellow, '빨간', a, red]
      : ['빨간', a, red, '노란', b, yellow];

    return {
      id,
      topicId: 'ratios',
      subtopic: '비례식 활용',
      difficulty,
      question: `빨간 물감과 노란 물감을 ${a} : ${b}의 비로 섞어 주황색 물감을 만들려고 합니다. ${given} 물감을 ${amount}mL 넣었다면 ${asked} 물감은 몇 mL 넣어야 하나요?`,
      hint: `구하려는 양을 □로 놓고, (빨간 물감) : (노란 물감)이 ${a} : ${josa(b, '과')} 같아지도록 비례식을 세워 보세요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(
        [
          '비례식 세우기',
          `(빨간 물감) : (노란 물감)으로 비례식을 세워요.\n${a} : ${b} = ${reversed ? `□ : ${yellow}` : `${red} : □`}`,
        ],
        [
          '몇 배인지 알아보기',
          `비에서 ${given} 물감은 ${term}인데 실제로는 ${amount}mL를 넣었어요.\n${amount} ÷ ${term} = ${m}, ${m}배예요.`,
        ],
        [
          `${asked} 물감의 양 구하기`,
          `${asked} 물감 ${other}도 ${m}배 해요.\n${other} × ${m} = ${answer}, ${asked} 물감은 ${answer}mL 넣어야 해요.`,
        ],
        check([a, yellow], [b, red]),
      ),
    };
  }

  if (type === 'concentration') {
    const total = pickOne(
      difficulty === 'easy'
        ? [100]
        : difficulty === 'medium'
          ? [100, 200]
          : [120, 150, 160, 180, 200],
    );
    let percent = randomInt(1, 12) * 5;
    while ((total * percent) % 100 !== 0) percent = randomInt(1, 12) * 5;
    const syrup = (total * percent) / 100;

    return {
      id,
      topicId: 'ratios',
      subtopic: '비율 활용 (진하기)',
      difficulty,
      context: '딸기 주스 만들기',
      question: `딸기 시럽 ${syrup}mL와 탄산수 ${total - syrup}mL를 섞어 딸기 주스를 만들었습니다. 주스 양에 대한 딸기 시럽 양의 비율은 몇 %인가요?`,
      hint: `기준량은 탄산수가 아니라 주스 전체의 양(시럽 + 탄산수)이에요!`,
      answerType: 'number',
      correctAnswer: percent,
      explanations: steps(
        [
          '기준량(주스 양) 구하기',
          `주스 양은 시럽과 탄산수를 합한 양이에요.\n${syrup} + ${total - syrup} = ${total}mL`,
        ],
        [
          '비율 구하기',
          `주스 ${total}mL가 기준량, 딸기 시럽 ${syrup}mL가 비교하는 양이에요.\n비율은 ${syrup} ÷ ${total} = ${syrup}/${total}`,
        ],
        ['백분율로 나타내기', `${percentLines(syrup, total)}\n딸기 시럽의 비율은 ${percent}%예요.`],
      ),
    };
  }

  if (type === 'speed') {
    // Distance stays within 200km: easy uses tens, others multiples of 5
    const trip = (): [number, number] => {
      let hours = randomInt(2, difficulty === 'easy' ? 3 : 4);
      let speed = difficulty === 'easy' ? randomInt(3, 6) * 10 : randomInt(6, 18) * 5;
      while (speed * hours > 200) {
        hours = randomInt(2, 4);
        speed = randomInt(6, 18) * 5;
      }
      return [hours, speed];
    };
    const [hours, speed] = trip();
    const distance = speed * hours;

    if (difficulty === 'hard') {
      // Two vehicles with different ratios, so the faster one is well defined
      let [hours2, speed2] = trip();
      while (speed2 === speed) [hours2, speed2] = trip();
      const best = Math.max(speed, speed2);
      const winner = speed > speed2 ? '자동차' : '버스';

      return {
        id,
        topicId: 'ratios',
        subtopic: '걸린 시간에 대한 거리의 비율 (속력)',
        difficulty,
        context: '누가 더 빠를까',
        question: `자동차는 ${hours}시간 동안 ${distance}km를, 버스는 ${hours2}시간 동안 ${speed2 * hours2}km를 달렸습니다. 둘 중 더 빠른 것은 1시간 동안 몇 km를 달린 셈인가요?`,
        hint: `걸린 시간에 대한 달린 거리의 비율(거리 ÷ 시간)이 클수록 빨라요. 자동차와 버스의 비율을 각각 구해 비교해요.`,
        answerType: 'number',
        correctAnswer: best,
        explanations: steps(
          [
            '자동차의 비율 구하기',
            `자동차가 1시간 동안 달린 거리를 구해요.\n${distance} ÷ ${hours} = ${speed}`,
          ],
          [
            '버스의 비율 구하기',
            `버스가 1시간 동안 달린 거리를 구해요.\n${speed2 * hours2} ÷ ${hours2} = ${speed2}`,
          ],
          [
            '비교하기',
            `${josa(best, '이')} ${Math.min(speed, speed2)}보다 커서 ${winner}가 더 빨라요.\n${winner}는 1시간 동안 ${best}km를 달린 셈이에요.`,
          ],
        ),
      };
    }

    return {
      id,
      topicId: 'ratios',
      subtopic: '걸린 시간에 대한 거리의 비율 (속력)',
      difficulty,
      context: '자동차 여행',
      question: `자동차가 ${hours}시간 동안 ${distance}km를 달렸습니다. 걸린 시간에 대한 달린 거리의 비율은 얼마인가요? (1시간 동안 달린 거리)`,
      hint: `걸린 시간이 기준량, 달린 거리가 비교하는 양이에요. 거리 ÷ 시간을 계산해요.`,
      answerType: 'number',
      correctAnswer: speed,
      explanations: steps(
        [
          '기준량과 비교하는 양 찾기',
          `'걸린 시간에 대한'이라고 했으니까 걸린 시간 ${hours}시간이 기준량이에요.\n달린 거리 ${distance}km는 비교하는 양이에요.`,
        ],
        [
          '비율 구하기',
          `비율은 (비교하는 양) ÷ (기준량)이에요.\n${distance} ÷ ${hours} = ${speed}, 1시간 동안 ${speed}km를 달린 셈이에요.`,
        ],
      ),
    };
  }

  if (type === 'percentage') {
    const total =
      difficulty === 'easy'
        ? pickOne([10, 100])
        : difficulty === 'medium'
          ? pickOne([20, 25, 40, 50])
          : pickOne([30, 60, 80, 120]);
    // Only parts that give a whole-number percent, e.g. multiples of 3 out of 30
    const step = total / gcd(total, 100);
    const part =
      difficulty === 'easy'
        ? randomInt(1, 9) * (total / 10)
        : randomInt(1, total / step - 1) * step;
    const percent = (part * 100) / total;

    return {
      id,
      topicId: 'ratios',
      subtopic: '백분율 (%)',
      difficulty,
      question: pickOne([
        `전체 ${total}명 중 안경을 쓴 학생이 ${part}명입니다. 안경을 쓴 학생의 비율을 백분율로 나타내면 몇 %인가요?`,
        `반장 선거에서 전체 ${total}표 중 ${KID_CALL}가 ${part}표를 얻었습니다. ${KID_CALL}의 득표율은 몇 %인가요?`,
        `${KID_CALL}가 농구 자유투를 ${total}번 던져 ${part}번 성공했습니다. 자유투 성공률은 몇 %인가요?`,
      ]),
      hint: `백분율은 기준량을 100으로 볼 때의 비율이에요. 비율을 분수로 쓴 다음 분모를 100으로 만들어 보세요.`,
      answerType: 'number',
      correctAnswer: percent,
      explanations: steps(
        [
          '비율을 분수로 나타내기',
          `전체 ${josa(total, '이')} 기준량, ${josa(part, '이')} 비교하는 양이에요.\n비율은 ${part} ÷ ${total} = ${part}/${total}`,
        ],
        ['백분율로 나타내기', percentLines(part, total)],
      ),
    };
  }

  if (type === 'proportion_equation') {
    // a : b = c : x with c = a × m and x = b × m
    const a =
      difficulty === 'easy'
        ? randomInt(2, 4)
        : difficulty === 'medium'
          ? randomInt(2, 6)
          : randomInt(5, 12);
    const [bMin, bMax] =
      difficulty === 'easy' ? [2, 6] : difficulty === 'medium' ? [3, 8] : [6, 15];
    // An n : n ratio makes the blank trivially equal to c
    let b = randomInt(bMin, bMax);
    while (b === a) b = randomInt(bMin, bMax);
    let multiplier =
      difficulty === 'easy'
        ? randomInt(2, 4)
        : difficulty === 'medium'
          ? randomInt(2, 6)
          : randomInt(4, 9);
    // Every term stays a two-digit number: 15 × 9 = 135 is more than a head should hold
    while (Math.max(a, b) * multiplier > 99) multiplier = randomInt(4, 9);
    const c = a * multiplier;
    const x = b * multiplier;
    const terms = [a, b, c, x];
    // Easy always blanks the last term; harder levels move the blank around
    const blank =
      difficulty === 'easy' ? 3 : difficulty === 'medium' ? pickOne([2, 3]) : randomInt(0, 3);
    const shown = terms.map((t, i) => (i === blank ? '□' : `${t}`));
    const answer = terms[blank];
    // The blank's partner in its pair (외항 or 내항) and the other pair, whose product is known
    const partner = terms[3 - blank];
    const [p, q] = blank % 3 === 0 ? [b, c] : [a, x];
    // Which term of the other ratio sits in the same place, and which term grew m times
    const [from, to] = blank % 2 === 0 ? [b, x] : [a, c];
    const same = blank < 2 ? terms[blank + 2] : terms[blank - 2];
    const grown = `앞의 비의 ${josa(from, '이')} 뒤의 비에서 ${josa(to, '이')} 되었어요. ${multiplier}배예요.`;
    const scaling =
      blank >= 2
        ? `${grown}\n${same}도 ${multiplier}배 하면 ${same} × ${multiplier} = ${answer}`
        : `${grown}\n□도 ${multiplier}배 하면 ${same}${copula(same)}.\n□ = ${same} ÷ ${multiplier} = ${answer}`;

    return {
      id,
      topicId: 'ratios',
      subtopic: '비례식의 성질',
      difficulty,
      question: `다음 비례식에서 □에 알맞은 수를 구하세요: ${shown[0]} : ${shown[1]} = ${shown[2]} : ${shown[3]}`,
      hint: `비례식에서 바깥쪽 두 수(외항)의 곱과 안쪽 두 수(내항)의 곱은 같아요. 두 비에서 같은 자리의 수가 몇 배가 되었는지 살펴봐도 좋아요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: [
        {
          title: '방법 1: 같은 자리의 수가 몇 배인지 보기',
          content: scaling,
        },
        {
          title: '방법 2: 외항의 곱 = 내항의 곱',
          content: `바깥쪽 두 수(외항)의 곱과 안쪽 두 수(내항)의 곱은 같아요.\n${partner} × □ = ${p} × ${q} = ${p * q}\n□ = ${p * q} ÷ ${partner} = ${answer}`,
        },
      ],
    };
  }

  if (type === 'unit_price') {
    const unitPrice = randomInt(2, difficulty === 'easy' ? 8 : 15) * 100;
    const unitCount = randomInt(2, difficulty === 'hard' ? 6 : 5);
    const totalPrice = unitPrice * unitCount;
    // Without the two zeros first: "18 ÷ 3 = 6이니까 1800 ÷ 3 = 600"
    const perPencil = `${totalPrice / 100} ÷ ${unitCount} = ${since(unitPrice / 100)} ${totalPrice} ÷ ${unitCount} = ${unitPrice}`;

    if (difficulty !== 'easy') {
      // The price of another number of pencils at the same rate
      let want = randomInt(2, 6);
      while (want === unitCount) want = randomInt(2, 6);

      return {
        id,
        topicId: 'ratios',
        subtopic: '비례 관계와 가격',
        difficulty,
        context: '문구점에서 연필 사기',
        question: `${KID_CALL}가 문구점에서 연필 ${unitCount}자루를 ${totalPrice}원에 샀습니다. 같은 연필 ${want}자루를 사려면 얼마가 필요한가요?`,
        hint: `연필 1자루의 값을 먼저 구하거나, ${unitCount} : ${totalPrice} = ${want} : □ 비례식을 세워 보세요.`,
        answerType: 'number',
        correctAnswer: unitPrice * want,
        explanations: steps(
          ['한 자루의 값 구하기', `전체 값을 자루 수로 나누어요.\n${perPencil}`],
          [
            `${want}자루의 값 구하기`,
            `한 자루의 값에 ${josa(want, '을')} 곱해요.\n${unitPrice / 100} × ${want} = ${since((unitPrice / 100) * want)} ${unitPrice} × ${want} = ${unitPrice * want}\n${want}자루를 사려면 ${unitPrice * want}원이 필요해요.`,
          ],
        ),
      };
    }

    return {
      id,
      topicId: 'ratios',
      subtopic: '비례 관계와 가격',
      difficulty,
      context: '문구점에서 연필 사기',
      question: `${KID_CALL}가 문구점에서 연필 ${unitCount}자루를 ${totalPrice}원에 샀습니다. 연필 1자루의 값은 얼마인가요?`,
      hint: `전체 가격을 연필 개수로 나누면 한 자루의 값을 알 수 있어요.`,
      answerType: 'number',
      correctAnswer: unitPrice,
      explanations: steps(
        [
          '한 자루의 값을 구하는 방법',
          `연필 ${unitCount}자루가 ${totalPrice}원이에요.\n한 자루의 값은 전체 값을 자루 수로 나누어 구해요.`,
        ],
        ['나누어 계산하기', `${perPencil}\n연필 1자루의 값은 ${unitPrice}원이에요.`],
      ),
    };
  }

  if (type === 'percent_of_number') {
    const percent = pickOne(
      difficulty === 'easy'
        ? [10, 50]
        : difficulty === 'medium'
          ? [10, 20, 25, 50, 75]
          : [5, 15, 30, 40, 60, 80],
    );
    const step = 100 / gcd(percent, 100); // smallest total that gives a whole-number answer
    const maxTotal = difficulty === 'hard' ? 200 : 100;
    let total = step * randomInt(Math.ceil(10 / step), Math.floor(maxTotal / step));
    // "100의 75%" would only repeat the percent
    while (total === 100) {
      total = step * randomInt(Math.ceil(10 / step), Math.floor(maxTotal / step));
    }
    const answer = (total * percent) / 100;
    const g = gcd(percent, 100); // 75% = 3/4, so divide by 4 and multiply by 3
    const [n, d] = [percent / g, 100 / g];
    const story = difficulty !== 'easy' && Math.random() < 0.5;

    return {
      id,
      topicId: 'ratios',
      subtopic: '백분율만큼 구하기',
      difficulty,
      question: story
        ? `사탕 ${total}개 중 ${percent}%를 친구에게 나누어 주었습니다. 친구에게 준 사탕은 몇 개인가요?`
        : `${total}의 ${percent}%는 얼마인가요?`,
      hint: `${percent}%는 전체를 100으로 나눈 것 중 ${percent}만큼이에요. 분수 ${josa(`${percent}/100`, '으로')} 바꾸어 생각해 보세요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(
        [
          '백분율을 분수로 바꾸기',
          `${percent}%는 ${percent}/100${copula(`${percent}/100`)}.${g > 1 ? ` 약분하면 ${n}/${d}${copula(`${n}/${d}`)}.` : ''}`,
        ],
        [
          '전체의 얼마인지 구하기',
          n === 1
            ? `${total}의 ${josa(`1/${d}`, '은')} ${josa(total, '을')} ${josa(d, '으로')} 똑같이 나눈 것 중 하나예요.\n${total} ÷ ${d} = ${answer}`
            : `${total}의 ${josa(`${n}/${d}`, '은')} ${josa(total, '을')} ${josa(d, '으로')} 나눈 것 중 ${n}만큼이에요.\n${total} ÷ ${d} = ${total / d}, ${total / d} × ${n} = ${answer}`,
        ],
        [
          '답 말하기',
          story
            ? `친구에게 준 사탕은 ${answer}개예요.`
            : `${total}의 ${percent}%는 ${answer}${copula(answer)}.`,
        ],
      ),
    };
  }

  if (type === 'ratio_to_percent') {
    const den = pickOne(
      difficulty === 'easy'
        ? [2, 4, 5, 10]
        : difficulty === 'medium'
          ? [4, 5, 10, 20, 25]
          : [20, 25, 50],
    );
    const num = randomNumerator(den);
    const percent = (num * 100) / den;
    const asDecimal = difficulty !== 'easy' && Math.random() < 0.4;
    const shown = asDecimal ? `${percent / 100}` : `${num}/${den}`;

    return {
      id,
      topicId: 'ratios',
      subtopic: '비율을 백분율로',
      difficulty,
      question: `비율 ${josa(shown, '을')} 백분율로 나타내면 몇 %인가요?`,
      hint: asDecimal
        ? `소수로 나타낸 비율에 100을 곱하면 백분율이에요.`
        : `분모가 100인 분수로 바꾸면 분자가 바로 백분율이에요.`,
      answerType: 'number',
      correctAnswer: percent,
      explanations: asDecimal
        ? steps(
            ['100 곱하기', `비율에 100을 곱하면 백분율이 돼요.\n${shown} × 100 = ${percent}`],
            ['% 붙이기', `기호 %를 붙이면 ${percent}%예요.`],
          )
        : steps(
            [
              '분모를 100으로 만들기',
              `분모 ${den}에 ${josa(100 / den, '을')} 곱하면 100이 돼요. 분자에도 ${josa(100 / den, '을')} 곱해요.\n${num}/${den} = ${percent}/100`,
            ],
            ['% 붙이기', `분모가 100일 때 분자가 백분율이에요.\n${percent}/100 = ${percent}%`],
          ),
    };
  }

  if (type === 'percent_remaining') {
    const unit = difficulty === 'easy' ? 10 : 5;
    const two = difficulty === 'hard';
    const p1 = randomInt(1, two ? 9 : 100 / unit - 1) * unit;
    const p2 = two ? randomInt(1, (90 - p1) / 5) * 5 : 0;
    const rest = 100 - p1 - p2;

    return {
      id,
      topicId: 'ratios',
      subtopic: '남은 비율 (백분율)',
      difficulty,
      question: two
        ? `${KID_CALL}가 공부한 시간 중 ${p1}%는 수학, ${p2}%는 국어였습니다. 나머지 과목을 공부한 시간은 전체의 몇 %인가요?`
        : `피자 한 판의 ${p1}%를 먹었습니다. 남은 피자는 전체의 몇 %인가요?`,
      hint: two
        ? `전체는 100%예요. 수학, 국어, 나머지 과목을 모두 합하면 100%가 돼요.`
        : `전체는 100%예요. 먹은 부분과 남은 부분을 합하면 100%가 돼요.`,
      answerType: 'number',
      correctAnswer: rest,
      explanations: two
        ? steps(
            ['전체는 100%', `공부한 시간 전체가 100%예요.`],
            [
              '수학과 국어 더하기',
              `${p1} + ${p2} = ${p1 + p2}, 수학과 국어를 공부한 시간은 ${p1 + p2}%예요.`,
            ],
            [
              '나머지 구하기',
              `전체에서 수학과 국어를 빼요.\n100 - ${p1 + p2} = ${rest}, 나머지 과목은 전체의 ${rest}%예요.`,
            ],
          )
        : steps(
            ['전체는 100%', `피자 한 판 전체가 100%예요.`],
            [
              '먹은 만큼 빼기',
              `전체에서 먹은 부분을 빼요.\n100 - ${p1} = ${rest}, 남은 피자는 전체의 ${rest}%예요.`,
            ],
          ),
    };
  }

  if (type === 'times_compare') {
    // The textbook compares two amounts by subtraction and by division before introducing 비
    const [big, small, unit, unitSubject] = pickOne([
      ['사과', '귤', '개', '개가'],
      ['남학생', '여학생', '명', '명이'],
      ['닭', '오리', '마리', '마리가'],
      ['빨간 구슬', '파란 구슬', '개', '개가'],
    ]);

    if (difficulty === 'hard') {
      // The smaller amount divided by the larger one is a fraction, e.g. 4 ÷ 12 = 1/3배
      const q = randomInt(2, 6);
      const p = randomNumerator(q);
      const m = randomInt(2, 6);

      return {
        id,
        topicId: 'ratios',
        subtopic: '두 수 비교하기 (몇 배)',
        difficulty,
        question: `${big} ${q * m}${unit}, ${small} ${p * m}${unitSubject} 있습니다. ${small} 수는 ${big} 수의 몇 배인지 기약분수로 나타내세요.`,
        hint: `${small} 수를 ${big} 수로 나누어 보세요. 나눗셈의 몫은 분수로 나타낼 수 있어요.`,
        answerType: 'fraction',
        correctAnswer: { num: p, den: q },
        explanations: steps(
          [
            '나눗셈으로 비교하기',
            `몇 배인지는 나눗셈으로 알아봐요.\n(${small} 수) ÷ (${big} 수) = ${p * m} ÷ ${q * m} = ${p * m}/${q * m}`,
          ],
          [
            '약분하기',
            `분자와 분모를 최대공약수 ${josa(m, '으로')} 나누어요.\n${p * m}/${q * m} = ${p}/${q}`,
          ],
          ['답 말하기', `${small} 수는 ${big} 수의 ${p}/${q}배예요.`],
        ),
      };
    }

    const b = difficulty === 'easy' ? randomInt(2, 5) : randomInt(3, 9);
    const k = difficulty === 'easy' ? randomInt(2, 5) : randomInt(3, 9);
    const a = b * k;

    return {
      id,
      topicId: 'ratios',
      subtopic: '두 수 비교하기 (몇 배)',
      difficulty,
      question: `${big} ${a}${unit}, ${small} ${b}${unitSubject} 있습니다. ${big} 수는 ${small} 수의 몇 배인가요?`,
      hint: `몇 배인지는 나눗셈으로 비교해요. (${big} 수) ÷ (${small} 수)를 계산해 보세요.`,
      answerType: 'number',
      correctAnswer: k,
      explanations: steps(
        [
          '비교하는 방법 고르기',
          `뺄셈으로 비교하면 '몇 ${unit} 더 많은지' 알 수 있어요.\n나눗셈으로 비교하면 '몇 배인지' 알 수 있어요.`,
        ],
        [
          '나눗셈으로 비교하기',
          `(${big} 수) ÷ (${small} 수) = ${a} ÷ ${b} = ${k}\n${big} 수는 ${small} 수의 ${k}배예요.`,
        ],
      ),
    };
  }

  if (type === 'compared_amount') {
    if (difficulty === 'hard') {
      // The base is asked: a ratio of 0.3 = 3/10 makes the compared amount 3 of the base's 10 equal parts
      const d = randomInt(2, 9);
      const m = randomInt(2, 9);
      const rate = d / 10;
      const compared = d * m;
      const base = 10 * m;

      return {
        id,
        topicId: 'ratios',
        subtopic: '기준량 구하기',
        difficulty,
        question: `비교하는 양이 ${compared}이고 비율이 ${rate}일 때 기준량은 얼마인가요?`,
        hint: `비율 ${josa(rate, '은')} ${d}/10${copula(d)}. 기준량을 10묶음으로 나누면 그중 ${d}묶음이 비교하는 양이에요.`,
        answerType: 'number',
        correctAnswer: base,
        explanations: steps(
          [
            '비율을 분수로 나타내기',
            `비율 ${josa(rate, '은')} ${josa(`${d}/10`, '과')} 같아요.\n기준량을 10묶음으로 똑같이 나누면 그중 ${d}묶음이 비교하는 양이에요.`,
          ],
          [
            '1묶음의 크기 구하기',
            `${d}묶음이 ${compared}${copula(compared)}.\n1묶음은 ${compared} ÷ ${d} = ${m}${copula(m)}.`,
          ],
          [
            '기준량 구하기',
            `기준량은 10묶음이에요.\n${m} × 10 = ${base}, 기준량은 ${base}${copula(base)}.`,
          ],
        ),
      };
    }

    // Easy gives the ratio as a decimal, medium as a fraction; both make a whole-number answer
    const den = difficulty === 'easy' ? 10 : randomInt(2, 9);
    const num = difficulty === 'easy' ? randomInt(1, 9) : randomNumerator(den);
    const base = den * randomInt(difficulty === 'easy' ? 1 : 2, difficulty === 'easy' ? 5 : 9);
    const compared = (base / den) * num;
    const rate = difficulty === 'easy' ? `${num / 10}` : `${num}/${den}`;
    const story = difficulty === 'medium' && Math.random() < 0.5;

    return {
      id,
      topicId: 'ratios',
      subtopic: '비교하는 양 구하기',
      difficulty,
      question: story
        ? `${KID_CALL}네 학년 학생 ${base}명 중 안경을 쓴 학생의 비율은 ${rate}입니다. 안경을 쓴 학생은 몇 명인가요?`
        : `기준량이 ${base}이고 비율이 ${rate}일 때 비교하는 양은 얼마인가요?`,
      hint: `비율은 기준량을 1로 볼 때 비교하는 양의 크기예요. (비교하는 양) = (기준량) × (비율)로 구해요.`,
      answerType: 'number',
      correctAnswer: compared,
      explanations: steps(
        [
          '식 세우기',
          story
            ? `전체 학생 수 ${base}명이 기준량이에요.\n(안경을 쓴 학생 수) = (기준량) × (비율) = ${base} × ${rate}`
            : `(비교하는 양) = (기준량) × (비율)이에요.\n${base} × ${josa(rate, '을')} 계산해요.`,
        ],
        difficulty === 'easy' && [
          '소수를 분수로 바꾸기',
          `${josa(rate, '은')} ${josa(`${num}/10`, '과')} 같아요.`,
        ],
        [
          '계산하기',
          `${
            num === 1
              ? `${josa(base, '을')} ${josa(den, '으로')} 나누어요.\n${base} ÷ ${den} = ${compared}`
              : `${josa(base, '을')} ${josa(den, '으로')} 나눈 다음 ${josa(num, '을')} 곱해요.\n${base} ÷ ${den} = ${base / den}, ${base / den} × ${num} = ${compared}`
          }\n${story ? `안경을 쓴 학생은 ${compared}명이에요.` : `비교하는 양은 ${compared}${copula(compared)}.`}`,
        ],
      ),
    };
  }

  if (type === 'population_density') {
    // Population stays within 200: easy uses tens, others multiples of 5
    const town = (): [number, number] => {
      let area = randomInt(2, difficulty === 'easy' ? 4 : 6);
      let density = difficulty === 'easy' ? randomInt(1, 5) * 10 : randomInt(2, 10) * 5;
      while (area * density > 200) {
        area = randomInt(2, 6);
        density = randomInt(2, 10) * 5;
      }
      return [area, density];
    };
    const [area, density] = town();
    const people = area * density;

    if (difficulty === 'hard') {
      // Two towns with different ratios, so the more crowded one is well defined
      let [area2, density2] = town();
      while (density2 === density) [area2, density2] = town();
      const best = Math.max(density, density2);
      const crowded = density > density2 ? '푸른' : '햇살';

      return {
        id,
        topicId: 'ratios',
        subtopic: '넓이에 대한 인구의 비율 (인구 밀도)',
        difficulty,
        context: '어느 마을이 더 붐빌까',
        question: `넓이가 ${area}km²인 푸른 마을에는 ${people}명이 살고, 넓이가 ${area2}km²인 햇살 마을에는 ${area2 * density2}명이 삽니다. 인구가 더 밀집한 마을은 1km²에 몇 명이 사는 셈인가요?`,
        hint: `넓이에 대한 인구의 비율(인구 ÷ 넓이)이 클수록 인구가 더 밀집해요. 두 마을의 비율을 각각 구해 비교해요.`,
        answerType: 'number',
        correctAnswer: best,
        explanations: steps(
          [
            '푸른 마을의 비율 구하기',
            `푸른 마을에서 1km²에 사는 사람 수를 구해요.\n${people} ÷ ${area} = ${density}`,
          ],
          [
            '햇살 마을의 비율 구하기',
            `햇살 마을에서 1km²에 사는 사람 수를 구해요.\n${area2 * density2} ÷ ${area2} = ${density2}`,
          ],
          [
            '비교하기',
            `${josa(best, '이')} ${Math.min(density, density2)}보다 커서 ${crowded} 마을이 더 밀집해요(빽빽하게 모여 살아요).\n${crowded} 마을은 1km²에 ${best}명이 사는 셈이에요.`,
          ],
        ),
      };
    }

    return {
      id,
      topicId: 'ratios',
      subtopic: '넓이에 대한 인구의 비율 (인구 밀도)',
      difficulty,
      context: '마을 인구',
      question: `넓이가 ${area}km²인 마을에 ${people}명이 살고 있습니다. 넓이에 대한 인구의 비율은 얼마인가요? (1km²에 사는 인구)`,
      hint: `넓이가 기준량, 인구가 비교하는 양이에요. 인구 ÷ 넓이를 계산해요.`,
      answerType: 'number',
      correctAnswer: density,
      explanations: steps(
        [
          '기준량과 비교하는 양 찾기',
          `'넓이에 대한'이라고 했으니까 넓이 ${area}km²가 기준량이에요.\n인구 ${people}명은 비교하는 양이에요.`,
        ],
        [
          '비율 구하기',
          `비율은 (비교하는 양) ÷ (기준량)이에요.\n${people} ÷ ${area} = ${density}, 1km²에 ${density}명이 사는 셈이에요.`,
        ],
      ),
    };
  }

  if (type === 'distribution_total') {
    // 비례배분 in reverse: one share (hard: sometimes the gap between shares) is given, the whole is asked
    const maxRatio = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 5 : 6;
    let r1 = randomInt(1, maxRatio);
    let r2 = randomInt(2, maxRatio);
    while (r1 === r2 || gcd(r1, r2) !== 1) {
      r1 = randomInt(1, maxRatio);
      r2 = randomInt(2, maxRatio);
    }
    const unit =
      difficulty === 'easy'
        ? randomInt(2, 6)
        : difficulty === 'medium'
          ? randomInt(3, 8)
          : randomInt(4, 10);
    const total = (r1 + r2) * unit;
    const friend = pickOne(['민수', '지우', '태호', '서연이']);
    const gap = difficulty === 'hard' && Math.random() < 0.4;
    const [hi, lo] = [Math.max(r1, r2), Math.min(r1, r2)];
    const [name, bundles] = Math.random() < 0.5 ? [KID_CALL, r1] : [friend, r2];
    const given = (gap ? hi - lo : bundles) * unit;
    const setup = `${KID_CALL}와 ${friend}가 스티커를 ${r1} : ${r2}의 비로 나누어 가졌더니`;

    return {
      id,
      topicId: 'ratios',
      subtopic: '비례배분으로 전체 구하기',
      difficulty,
      context: '스티커 나누기',
      question: gap
        ? `${setup} ${r1 > r2 ? KID_CALL : friend}가 ${r1 > r2 ? friend : KID_CALL}보다 ${given}장 더 많이 가졌습니다. 처음에 있던 스티커는 모두 몇 장일까요?`
        : `${setup} ${name}가 ${given}장을 가졌습니다. 처음에 있던 스티커는 모두 몇 장일까요?`,
      hint: gap
        ? `두 사람의 몫은 (${hi} - ${lo} = ${hi - lo})묶음만큼 차이가 나요. 1묶음이 몇 장인지 먼저 구해 보세요!`
        : `${name}의 몫은 전체 (${r1} + ${r2} = ${r1 + r2})묶음 중 ${bundles}묶음이에요. 1묶음이 몇 장인지 먼저 구해 보세요!`,
      answerType: 'number',
      correctAnswer: total,
      explanations: steps(
        [
          '몫을 묶음으로 생각하기',
          `${r1} : ${josa(r2, '으로')} 나누었으니까 ${KID_CALL}는 ${r1}묶음, ${friend}는 ${r2}묶음을 가졌어요.`,
        ],
        [
          '1묶음의 크기 구하기',
          // 1 bundle needs no division
          gap
            ? hi - lo === 1
              ? `두 사람의 차는 ${hi} - ${lo} = 1묶음이에요.\n그 1묶음이 바로 ${given}장이에요.`
              : `두 사람의 차는 ${hi} - ${lo} = ${hi - lo}묶음이에요.\n${hi - lo}묶음이 ${given}장이니까 1묶음은 ${given} ÷ ${hi - lo} = ${unit}장이에요.`
            : bundles === 1
              ? `${name}는 1묶음을 가졌어요.\n1묶음이 바로 ${given}장이에요.`
              : `${name}의 ${bundles}묶음이 ${given}장이에요.\n1묶음은 ${given} ÷ ${bundles} = ${unit}장이에요.`,
        ],
        [
          '전체 구하기',
          `전체는 ${r1} + ${r2} = ${r1 + r2}묶음이에요.\n${unit} × ${r1 + r2} = ${total}, 처음에 있던 스티커는 모두 ${total}장이에요.`,
        ],
      ),
    };
  }

  // Proportional distribution
  const maxRatio = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 5 : 6;
  // Distinct terms already in simplest form, so no 3 : 3 or 4 : 6
  let r1 = randomInt(1, maxRatio);
  let r2 = randomInt(2, maxRatio);
  while (r1 === r2 || gcd(r1, r2) !== 1) {
    r1 = randomInt(1, maxRatio);
    r2 = randomInt(2, maxRatio);
  }
  const unit =
    difficulty === 'easy'
      ? randomInt(2, 6)
      : difficulty === 'medium'
        ? randomInt(3, 8)
        : randomInt(4, 10);
  const total = (r1 + r2) * unit;
  // Names in their particle-ready form (서연 → 서연이) so '가/와/의' reads naturally
  const friend = pickOne(['민수', '지우', '태호', '서연이']);
  const isFirst = Math.random() > 0.5;
  const targetName = isFirst ? KID_CALL : friend;
  const targetRatio = isFirst ? r1 : r2;
  const targetAns = targetRatio * unit;
  // Hard sometimes asks how many more the larger share gets
  const gap = difficulty === 'hard' && Math.random() < 0.4;
  const gapRatio = Math.abs(r1 - r2);
  const setup = `스티커 ${total}장을 ${KID_CALL}와 ${friend}가 ${r1} : ${r2}의 비로 나누어 가지려고 합니다.`;

  return {
    id,
    topicId: 'ratios',
    subtopic: '비례배분',
    difficulty,
    context: '스티커 나누기',
    question: gap
      ? `${setup} 두 사람이 갖게 될 스티커 수의 차는 몇 장일까요?`
      : `${setup} ${targetName}가 갖게 될 스티커는 몇 장일까요?`,
    hint: gap
      ? `전체를 (${r1} + ${r2} = ${r1 + r2})묶음으로 똑같이 나눈 다음, 두 사람의 묶음 수의 차가 몇 장인지 구하면 돼요!`
      : `전체를 (${r1} + ${r2} = ${r1 + r2})묶음으로 똑같이 나눈 다음, 그중 ${targetRatio}묶음이 몇 장인지 구하면 돼요!`,
    answerType: 'number',
    correctAnswer: gap ? gapRatio * unit : targetAns,
    explanations: steps(
      [
        '전체를 묶음으로 나누기',
        `${r1} : ${josa(r2, '으로')} 나누니까 ${KID_CALL}는 ${r1}묶음, ${friend}는 ${r2}묶음을 가져요.\n전체는 ${r1} + ${r2} = ${r1 + r2}묶음이에요.`,
      ],
      [
        '1묶음의 크기 구하기',
        `스티커 ${total}장을 ${r1 + r2}묶음으로 똑같이 나누어요.\n${total} ÷ ${r1 + r2} = ${unit}, 1묶음은 ${unit}장이에요.`,
      ],
      gap
        ? [
            '두 사람의 차 구하기',
            `두 사람의 차는 ${Math.max(r1, r2)} - ${Math.min(r1, r2)} = ${gapRatio}묶음이에요.\n${
              gapRatio === 1
                ? `1묶음이 ${unit}장이니까 스티커 수의 차는 ${unit}장이에요.`
                : `${unit} × ${gapRatio} = ${gapRatio * unit}, 스티커 수의 차는 ${gapRatio * unit}장이에요.`
            }`,
          ]
        : [
            `${targetName}의 몫 구하기`,
            `${targetName}는 ${r1 + r2}묶음 중 ${targetRatio}묶음을 가져요.\n${
              targetRatio === 1
                ? `1묶음이 ${unit}장이니까 ${targetName}가 갖게 될 스티커는 ${targetAns}장이에요.`
                : `${unit} × ${targetRatio} = ${targetAns}, ${targetName}가 갖게 될 스티커는 ${targetAns}장이에요.`
            }`,
          ],
    ),
  };
}
