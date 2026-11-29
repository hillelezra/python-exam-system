/**
 * פייתון ט מתוקן – 4 גרסאות רנדומליות מקבילות (גרסה 1 עד 4)
 * - סעיף א': כותרות והנחיות נקיות בכל שאלה (הסבר השאלה, דוגמה, כמה סעיפים לענות וניקוד מקסימלי).
 * - סעיף ב': 4 גרסאות שונות בפרמטרים (מספרים, טווחים, טקסטים ומיקומים) באותה רמת קושי.
 * - סעיף ד': סעיפים 5.1, 5.3, 6.1, 6.3 הומרו מלולאות על רשימות ללולאות על טקסט (מחרוזות).
 */

function buildVersionQuestions(v) {
  // v is 1, 2, 3, or 4
  const idx = v - 1;

  // ====================================================
  // שאלה 1: תנאים וביטויים בוליאניים (6 מתוך 8 סעיפים – 3 נק' לסעיף, סה"כ 18 נק')
  // ====================================================
  const sumTarget = [20, 30, 40, 50][idx];
  const mulFactor = [2, 3, 4, 5][idx];
  const diffMin = [5, 8, 10, 6][idx];
  const gtTarget = [10, 20, 15, 30][idx];
  const digitTarget = [3, 4, 5, 7][idx];
  const modTarget = [5, 4, 6, 10][idx];
  const divTarget = [4, 5, 3, 6][idx];

  const q1Items = [
    {
      id: 'g9_q1_1',
      label: 'סעיף 1',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 > num2:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=10, num2=5',
      sampleNo: 'num1=5, num2=10',
      explanation: 'התנאי בודק האם num1 גדול ממש מ-num2 (num1 > num2).'
    },
    {
      id: 'g9_q1_2',
      label: 'סעיף 2',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 + num2 == ${sumTarget}:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: `num1=${sumTarget - 8}, num2=8`,
      sampleNo: 'num1=10, num2=5',
      explanation: `התנאי בודק האם סכום שני המספרים שווה בדיוק ל-${sumTarget} (num1 + num2 == ${sumTarget}).`
    },
    {
      id: 'g9_q1_3',
      label: 'סעיף 3',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 * ${mulFactor} != num2:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=3, num2=10',
      sampleNo: `num1=3, num2=${3 * mulFactor}`,
      explanation: `התנאי בודק אי-שוויון: num1 * ${mulFactor} != num2. כדי שידפיס NO צריך ש-num2 יהיה בדיוק פי ${mulFactor} מ-num1.`
    },
    {
      id: 'g9_q1_4',
      label: 'סעיף 4',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 - num2 >= ${diffMin}:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: `num1=${diffMin + 10}, num2=4`,
      sampleNo: 'num1=5, num2=4',
      explanation: `התנאי בודק האם ההפרש num1 פחות num2 הוא לפחות ${diffMin}.`
    },
    {
      id: 'g9_q1_5',
      label: 'סעיף 5',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 % 2 == 0 and num2 > ${gtTarget}:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: `num1=4, num2=${gtTarget + 2}`,
      sampleNo: `num1=3, num2=${gtTarget + 2}`,
      explanation: `כדי שידפיס YES צריך שגם num1 יהיה זוגי וגם num2 יהיה גדול מ-${gtTarget}.`
    },
    {
      id: 'g9_q1_6',
      label: 'סעיף 6',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 // 10 == ${digitTarget} or num2 % 10 == ${digitTarget}:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: `num1=${digitTarget * 10 + 5}, num2=10`,
      sampleNo: 'num1=15, num2=12',
      explanation: `מספיק שספרת העשרות של num1 תהיה ${digitTarget} או שספרת האחדות של num2 תהיה ${digitTarget}.`
    },
    {
      id: 'g9_q1_7',
      label: 'סעיף 7',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif (num1 + num2) % ${modTarget} == 0 and num1 != num2:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: `num1=1, num2=${modTarget - 1}`,
      sampleNo: `num1=${modTarget}, num2=${modTarget}`,
      explanation: `כדי שידפיס YES סכום המספרים צריך להתחלק ב-${modTarget} ללא שארית וגם אסור שיהיו שווים זה לזה.`
    },
    {
      id: 'g9_q1_8',
      label: 'סעיף 8',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif (num1 % 3 == 0 or num2 // 2 == ${divTarget}) and num1 > 0:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=6, num2=1',
      sampleNo: `num1=-3, num2=${divTarget * 2}`,
      explanation: `כדי שידפיס YES חייב להתקיים ש-num1 חיובי ובנוסף או שהוא מתחלק ב-3 או ש-num2 // 2 == ${divTarget}.`
    }
  ];

  // ====================================================
  // שאלה 2: לולאות for ו-while (6 מתוך 8 סעיפים – 3 נק' לסעיף, סה"כ 18 נק')
  // ====================================================
  const q2Configs = [
    // Version 1
    [
      { code: `for i in range(4):\n    print(i, end=" ")`, options: ['1 2 3 4', '0 1 2 3', '0 1 2 3 4', '1 2 3'], expected: '0 1 2 3', exp: 'range(4) מייצר את המספרים מ-0 עד 3 (לא כולל 4): 0 1 2 3.' },
      { code: `for i in range(2, 6):\n    print(i * 2, end=" ")`, options: ['4 6 8 10 12', '2 4 6 8 10', '4 6 8 10', '2 3 4 5'], expected: '4 6 8 10', exp: 'הלולאה עוברת על 2, 3, 4, 5 ומדפיסה כל מספר כפול 2: 4 6 8 10.' },
      { code: `x = 1\nwhile x <= 4:\n    print(x, end=" ")\n    x = x + 1`, options: ['1 2 3', '1 2 3 4', '2 3 4 5', '0 1 2 3 4'], expected: '1 2 3 4', exp: 'x מתחיל מ-1 ורץ כל עוד x <= 4 (כולל 4): 1 2 3 4.' },
      { code: `for i in range(1, 10, 3):\n    print(i, end=" ")`, options: ['1 4 7 10', '1 3 6 9', '1 4 7', '3 6 9'], expected: '1 4 7', exp: 'מתחיל ב-1 בקפיצות של 3 עד 10 (לא כולל 10): 1 4 7.' },
      { code: `for i in range(10, 2, -2):\n    print(i, end=" ")`, options: ['10 8 6 4 2', '10 8 6 4', '8 6 4 2', '10 9 8 7 6 5 4 3'], expected: '10 8 6 4', exp: 'יורד מ-10 בקפיצות של 2- ועוצר לפני 2: 10 8 6 4.' },
      { code: `total = 0\nfor i in range(1, 6, 2):\n    total = total + i\nprint(total)`, options: ['9', '15', '6', '12'], expected: '9', exp: 'סכום האיברים 1 + 3 + 5 הוא 9.' },
      { code: `n = 15\nwhile n > 3:\n    print(n, end=" ")\n    n = n - 4`, options: ['15 11 7 3', '11 7 3', '15 11 7', '15 12 9 6'], expected: '15 11 7', exp: 'n יורד ב-4 בכל סיבוב: 15, 11, 7 (ב-3 התנאי n > 3 נעצר).' },
      { code: `count = 0\nnum = 2\nwhile num < 20:\n    num = num * 2\n    count = count + 1\nprint(count, num)`, options: ['3 16', '4 32', '4 16', '5 32'], expected: '4 32', exp: 'num מוכפל ב-2 ארבע פעמים (4, 8, 16, 32) עד שעובר את 20 -> 4 32.' }
    ],
    // Version 2
    [
      { code: `for i in range(5):\n    print(i, end=" ")`, options: ['1 2 3 4 5', '0 1 2 3 4', '0 1 2 3 4 5', '1 2 3 4'], expected: '0 1 2 3 4', exp: 'range(5) מייצר את המספרים מ-0 עד 4 (לא כולל 5): 0 1 2 3 4.' },
      { code: `for i in range(1, 5):\n    print(i * 3, end=" ")`, options: ['3 6 9 12 15', '1 3 6 9', '3 6 9 12', '1 2 3 4'], expected: '3 6 9 12', exp: 'הלולאה עוברת על 1, 2, 3, 4 ומדפיסה כל מספר כפול 3: 3 6 9 12.' },
      { code: `x = 2\nwhile x <= 5:\n    print(x, end=" ")\n    x = x + 1`, options: ['2 3 4', '2 3 4 5', '1 2 3 4 5', '2 3 4 5 6'], expected: '2 3 4 5', exp: 'x מתחיל מ-2 ורץ כל עוד x <= 5 (כולל 5): 2 3 4 5.' },
      { code: `for i in range(2, 11, 3):\n    print(i, end=" ")`, options: ['2 5 8 11', '2 4 6 8', '2 5 8', '5 8 11'], expected: '2 5 8', exp: 'מתחיל ב-2 בקפיצות של 3 עד 11 (לא כולל 11): 2 5 8.' },
      { code: `for i in range(12, 4, -2):\n    print(i, end=" ")`, options: ['12 10 8 6 4', '12 10 8 6', '10 8 6 4', '12 11 10 9'], expected: '12 10 8 6', exp: 'יורד מ-12 בקפיצות של 2- ועוצר לפני 4: 12 10 8 6.' },
      { code: `total = 0\nfor i in range(2, 7, 2):\n    total = total + i\nprint(total)`, options: ['12', '18', '6', '10'], expected: '12', exp: 'סכום האיברים 2 + 4 + 6 הוא 12.' },
      { code: `n = 18\nwhile n > 6:\n    print(n, end=" ")\n    n = n - 4`, options: ['18 14 10 6', '14 10 6', '18 14 10', '18 15 12 9'], expected: '18 14 10', exp: 'n יורד ב-4 בכל סיבוב: 18, 14, 10 (ב-6 התנאי n > 6 נעצר).' },
      { code: `count = 0\nnum = 3\nwhile num < 20:\n    num = num * 2\n    count = count + 1\nprint(count, num)`, options: ['2 12', '3 24', '3 12', '4 24'], expected: '3 24', exp: 'num מוכפל ב-2 שלוש פעמים (6, 12, 24) עד שעובר את 20 -> 3 24.' }
    ],
    // Version 3
    [
      { code: `for i in range(3):\n    print(i, end=" ")`, options: ['1 2 3', '0 1 2', '0 1 2 3', '1 2'], expected: '0 1 2', exp: 'range(3) מייצר את המספרים מ-0 עד 2 (לא כולל 3): 0 1 2.' },
      { code: `for i in range(3, 7):\n    print(i * 2, end=" ")`, options: ['6 8 10 12 14', '3 6 8 10', '6 8 10 12', '3 4 5 6'], expected: '6 8 10 12', exp: 'הלולאה עוברת על 3, 4, 5, 6 ומדפיסה כל מספר כפול 2: 6 8 10 12.' },
      { code: `x = 3\nwhile x <= 6:\n    print(x, end=" ")\n    x = x + 1`, options: ['3 4 5', '3 4 5 6', '1 2 3 4 5 6', '4 5 6 7'], expected: '3 4 5 6', exp: 'x מתחיל מ-3 ורץ כל עוד x <= 6 (כולל 6): 3 4 5 6.' },
      { code: `for i in range(1, 13, 4):\n    print(i, end=" ")`, options: ['1 5 9 13', '1 4 8 12', '1 5 9', '5 9 13'], expected: '1 5 9', exp: 'מתחיל ב-1 בקפיצות של 4 עד 13 (לא כולל 13): 1 5 9.' },
      { code: `for i in range(8, 0, -2):\n    print(i, end=" ")`, options: ['8 6 4 2 0', '8 6 4 2', '6 4 2 0', '8 7 6 5'], expected: '8 6 4 2', exp: 'יורד מ-8 בקפיצות של 2- ועוצר לפני 0: 8 6 4 2.' },
      { code: `total = 0\nfor i in range(1, 8, 3):\n    total = total + i\nprint(total)`, options: ['12', '15', '8', '5'], expected: '12', exp: 'סכום האיברים 1 + 4 + 7 הוא 12.' },
      { code: `n = 14\nwhile n > 5:\n    print(n, end=" ")\n    n = n - 3`, options: ['14 11 8 5', '11 8 5', '14 11 8', '14 10 6'], expected: '14 11 8', exp: 'n יורד ב-3 בכל סיבוב: 14, 11, 8 (ב-5 התנאי n > 5 נעצר).' },
      { code: `count = 0\nnum = 1\nwhile num < 15:\n    num = num * 2\n    count = count + 1\nprint(count, num)`, options: ['3 8', '4 16', '4 8', '5 16'], expected: '4 16', exp: 'num מוכפל ב-2 ארבע פעמים (2, 4, 8, 16) עד שעובר את 15 -> 4 16.' }
    ],
    // Version 4
    [
      { code: `for i in range(6):\n    print(i, end=" ")`, options: ['1 2 3 4 5 6', '0 1 2 3 4 5', '0 1 2 3 4 5 6', '1 2 3 4 5'], expected: '0 1 2 3 4 5', exp: 'range(6) מייצר את המספרים מ-0 עד 5 (לא כולל 6): 0 1 2 3 4 5.' },
      { code: `for i in range(1, 4):\n    print(i * 4, end=" ")`, options: ['4 8 12 16', '1 4 8 12', '4 8 12', '1 2 3'], expected: '4 8 12', exp: 'הלולאה עוברת על 1, 2, 3 ומדפיסה כל מספר כפול 4: 4 8 12.' },
      { code: `x = 4\nwhile x <= 7:\n    print(x, end=" ")\n    x = x + 1`, options: ['4 5 6', '4 5 6 7', '4 5 6 7 8', '0 4 5 6 7'], expected: '4 5 6 7', exp: 'x מתחיל מ-4 ורץ כל עוד x <= 7 (כולל 7): 4 5 6 7.' },
      { code: `for i in range(3, 12, 3):\n    print(i, end=" ")`, options: ['3 6 9 12', '3 5 7 9', '3 6 9', '6 9 12'], expected: '3 6 9', exp: 'מתחיל ב-3 בקפיצות של 3 עד 12 (לא כולל 12): 3 6 9.' },
      { code: `for i in range(14, 6, -2):\n    print(i, end=" ")`, options: ['14 12 10 8 6', '14 12 10 8', '12 10 8 6', '14 10 6'], expected: '14 12 10 8', exp: 'יורד מ-14 בקפיצות של 2- ועוצר לפני 6: 14 12 10 8.' },
      { code: `total = 0\nfor i in range(3, 8, 2):\n    total = total + i\nprint(total)`, options: ['15', '18', '8', '12'], expected: '15', exp: 'סכום האיברים 3 + 5 + 7 הוא 15.' },
      { code: `n = 20\nwhile n > 5:\n    print(n, end=" ")\n    n = n - 5`, options: ['20 15 10 5', '15 10 5', '20 15 10', '20 16 12 8'], expected: '20 15 10', exp: 'n יורד ב-5 בכל סיבוב: 20, 15, 10 (ב-5 התנאי n > 5 נעצר).' },
      { code: `count = 0\nnum = 5\nwhile num < 35:\n    num = num * 2\n    count = count + 1\nprint(count, num)`, options: ['2 20', '3 40', '3 20', '4 40'], expected: '3 40', exp: 'num מוכפל ב-2 שלוש פעמים (10, 20, 40) עד שעובר את 35 -> 3 40.' }
    ]
  ][idx];

  const q2Items = q2Configs.map((c, i) => ({
    id: `g9_q2_${i + 1}`,
    label: `סעיף ${i + 1}`,
    points: 3,
    code: c.code,
    options: c.options,
    expectedOutput: c.expected,
    explanation: c.exp
  }));

  // ====================================================
  // שאלה 3: מחרוזות ופעולות על טקסט (6 מתוך 8 סעיפים – 3 נק' לסעיף, סה"כ 18 נק')
  // ====================================================
  const strPairs = [
    { s1: 'PYTHON', s2: 'PROGRAM' }, // v1 (len 6, len 7)
    { s1: 'CODING', s2: 'NETWORK' }, // v2 (len 6, len 7)
    { s1: 'SYSTEM', s2: 'DEVELOP' }, // v3 (len 6, len 7)
    { s1: 'MODULE', s2: 'PACKAGE' }  // v4 (len 6, len 7)
  ];
  const { s1, s2 } = strPairs[idx];
  const revS1 = s1.split('').reverse().join('');

  const q3Raw = [
    {
      expr: 'res = s1[0] + s2[3]',
      ans: `"${s1[0] + s2[3]}"`,
      wrongs: [`"${s1[1] + s2[1]}"`, `"${s1[0] + s2[2]}"`, `"${s1[1] + s2[3]}"`],
      exp: `s1[0] הוא '${s1[0]}' ו-s2[3] הוא '${s2[3]}', ולכן חיבורם הוא "${s1[0] + s2[3]}".`
    },
    {
      expr: 'res = s1[2] + s2[0] + s1[5]',
      ans: `"${s1[2] + s2[0] + s1[5]}"`,
      wrongs: [`"${s1[1] + s2[0] + s1[5]}"`, `"${s1[2] + s2[1] + s1[4]}"`, `"${s1[3] + s2[0] + s1[4]}"`],
      exp: `s1[2] הוא '${s1[2]}', s2[0] הוא '${s2[0]}', ו-s1[5] הוא '${s1[5]}'.`
    },
    {
      expr: 'res = s1[-1] + s2[-2]',
      ans: `"${s1[5] + s2[5]}"`,
      wrongs: [`"${s1[5] + s2[6]}"`, `"${s1[4] + s2[5]}"`, `"${s1[4] + s2[6]}"`],
      exp: `s1[-1] הוא התו האחרון ב-s1 ('${s1[5]}'), ו-s2[-2] הוא התו הלפני-אחרון ב-s2 ('${s2[5]}').`
    },
    {
      expr: 'res = s1[1:4]',
      ans: `"${s1.slice(1, 4)}"`,
      wrongs: [`"${s1.slice(1, 5)}"`, `"${s1.slice(0, 4)}"`, `"${s1.slice(2, 5)}"`],
      exp: `החיתוך s1[1:4] לוקח את התווים באינדקסים 1, 2, 3 מתוך "${s1}".`
    },
    {
      expr: 'res = s1[:2] + s2[4:]',
      ans: `"${s1.slice(0, 2) + s2.slice(4)}"`,
      wrongs: [`"${s1.slice(0, 2) + s2.slice(3)}"`, `"${s1.slice(0, 3) + s2.slice(4)}"`, `"${s1.slice(0, 1) + s2.slice(3)}"`],
      exp: `s1[:2] הם 2 התווים הראשונים של s1 ("${s1.slice(0, 2)}"), ו-s2[4:] הוא החלק מאינדקס 4 עד הסוף ב-s2 ("${s2.slice(4)}").`
    },
    {
      expr: 'res = s2[1:5:2] + s1[0]',
      ans: `"${s2[1] + s2[3] + s1[0]}"`,
      wrongs: [`"${s2[1] + s2[2] + s1[0]}"`, `"${s2[0] + s2[3] + s1[1]}"`, `"${s2[2] + s2[3] + s1[0]}"`],
      exp: `s2[1:5:2] לוקח את אינדקסים 1 ו-3 ב-s2 ("${s2[1] + s2[3]}"), ומוסיף את s1[0] ('${s1[0]}').`
    },
    {
      expr: 'res = s1[::-1][:3]',
      ans: `"${revS1.slice(0, 3)}"`,
      wrongs: [`"${s1.slice(0, 3)}"`, `"${revS1.slice(1, 4)}"`, `"${revS1.slice(0, 4)}"`],
      exp: `s1[::-1] הופך את "${s1}" ל-"${revS1}", ואז [:3] לוקח את 3 התווים הראשונים.`
    },
    {
      expr: 'res = s2[len(s1) - 2] + s1[len(s2) - 4]',
      ans: `"${s2[4] + s1[3]}"`,
      wrongs: [`"${s2[5] + s1[4]}"`, `"${s2[5] + s1[3]}"`, `"${s2[3] + s1[4]}"`],
      exp: `אורך s1 הוא 6 ולכן s2[4] הוא '${s2[4]}'. אורך s2 הוא 7 ולכן s1[3] הוא '${s1[3]}'.`
    }
  ];

  const q3Items = q3Raw.map((r, i) => {
    // Place correct answer at varied positions
    const opts = r.wrongs.slice();
    opts.splice(i % 4, 0, r.ans);
    return {
      id: `g9_q3_${i + 1}`,
      label: `סעיף ${i + 1}`,
      points: 3,
      code: `s1 = "${s1}"\ns2 = "${s2}"\n${r.expr}\nprint(res)`,
      options: opts,
      expectedOutput: r.ans,
      explanation: r.exp
    };
  });

  // ====================================================
  // שאלה 4: רשימות ופעולות בסיסיות (6 מתוך 8 סעיפים – 3 נק' לסעיף, סה"כ 18 נק')
  // ====================================================
  const d = idx * 10; // 0, 10, 20, 30 offset for version variety
  const m0 = [4, 5, 3, 6][idx];
  const q4Items = [
    {
      id: 'g9_q4_1',
      label: 'סעיף 1',
      points: 3,
      code: `nums = [${10 + d}, ${20 + d}, ${30 + d}, ${40 + d}]\nprint(nums[1] + nums[3])`,
      options: [`${40 + 2 * d}`, `${50 + 2 * d}`, `${60 + 2 * d}`, `${70 + 2 * d}`],
      expectedOutput: `${60 + 2 * d}`,
      explanation: `nums[1] הוא ${20 + d} ו-nums[3] הוא ${40 + d}. סכומם הוא ${60 + 2 * d}.`
    },
    {
      id: 'g9_q4_2',
      label: 'סעיף 2',
      points: 3,
      code: `nums = [5, 12, 8, 3]\nnums.append(${10 + d})\nprint(len(nums))`,
      options: ['4', '5', `${10 + d}`, '6'],
      expectedOutput: '5',
      explanation: 'ברשימה היו 4 איברים, ולאחר הוספת איבר אחד ב-append אורך הרשימה הוא 5.'
    },
    {
      id: 'g9_q4_3',
      label: 'סעיף 3',
      points: 3,
      code: `nums = [${m0}, 7, 2, 9]\nnums[1] = nums[0] * 3\nprint(nums)`,
      options: [
        `[${m0 * 3}, 7, 2, 9]`,
        `[${m0}, 21, 2, 9]`,
        `[${m0}, ${m0 * 3}, 2, 9]`,
        `[${m0}, 7, ${m0 * 3}, 9]`
      ],
      expectedOutput: `[${m0}, ${m0 * 3}, 2, 9]`,
      explanation: `nums[0] * 3 הוא ${m0 * 3}, והוא מחליף את האיבר שבאינדקס 1 (במקום 7).`
    },
    {
      id: 'g9_q4_4',
      label: 'סעיף 4',
      points: 3,
      code: `a = [1, 2]\nb = [${3 + idx}, ${4 + idx}]\nc = a + b\nprint(c[2])`,
      options: ['2', `${3 + idx}`, `${4 + idx}`, `[${3 + idx}, ${4 + idx}]`],
      expectedOutput: `${3 + idx}`,
      explanation: `חיבור הרשימות יוצר את c = [1, 2, ${3 + idx}, ${4 + idx}]. האיבר באינדקס 2 הוא ${3 + idx}.`
    },
    {
      id: 'g9_q4_5',
      label: 'סעיף 5',
      points: 3,
      code: `nums = [10, 20, 30, 40]\nnums.insert(1, ${15 + idx})\nnums.pop()\nprint(nums)`,
      options: [
        `[${15 + idx}, 20, 30, 40]`,
        `[10, ${15 + idx}, 20, 30]`,
        `[10, 20, ${15 + idx}, 30]`,
        `[10, ${15 + idx}, 30, 40]`
      ],
      expectedOutput: `[10, ${15 + idx}, 20, 30]`,
      explanation: `insert(1, ${15 + idx}) מכניס את ${15 + idx} לאינדקס 1, ואז pop() מסיר את האיבר האחרון (40).`
    },
    {
      id: 'g9_q4_6',
      label: 'סעיף 6',
      points: 3,
      code: `nums = [${6 + idx}, 2, ${8 + idx}, 4]\nnew_list = [nums[0] + nums[-1], max(nums)]\nprint(new_list)`,
      options: [
        `[${10 + idx}, ${8 + idx}]`,
        `[${8 + idx}, ${8 + idx}]`,
        `[${10 + idx}, 4]`,
        `[${14 + idx}, ${8 + idx}]`
      ],
      expectedOutput: `[${10 + idx}, ${8 + idx}]`,
      explanation: `nums[0] + nums[-1] הוא ${6 + idx} + 4 = ${10 + idx}, והערך המקסימלי max(nums) הוא ${8 + idx}.`
    },
    {
      id: 'g9_q4_7',
      label: 'סעיף 7',
      points: 3,
      code: `nums = [15, 5, 25, 10]\nnums.remove(5)\nres = sum(nums) // len(nums)\nprint(res)`,
      options: ['13', '16', '17', '50'],
      expectedOutput: '16',
      explanation: 'לאחר הסרת 5 נשארים 3 איברים [15, 25, 10] שסכומם 50. בחלוקה שלמה: 50 // 3 = 16.'
    },
    {
      id: 'g9_q4_8',
      label: 'סעיף 8',
      points: 3,
      code: `nums = [3, 6, 9, 12, 15]\npart = nums[1:4]\npart[1] = part[0] + part[2]\nprint(part)`,
      options: ['[6, 18, 12]', '[6, 9, 12]', '[3, 18, 12]', '[6, 15, 12]'],
      expectedOutput: '[6, 18, 12]',
      explanation: 'החיתוך nums[1:4] נותן part = [6, 9, 12]. לאחר מכן part[1] מתעדכן ל-6 + 12 = 18 -> [6, 18, 12].'
    }
  ];

  // ====================================================
  // שאלה 5: הבנת קוד משולב על מחרוזות (סעיפים 5.1 ו-5.3 הומרו ללולאות על טקסט!)
  // ====================================================
  const ch51 = ['a', 'e', 'o', 'i'][idx];
  const ch53A = ['A', 'P', 'M', 'S'][idx];
  const ch53B = ['Z', 'N', 'K', 'T'][idx];

  const q5Items = [
    {
      id: 'g9_q5_1',
      label: 'סעיף 5.1',
      points: 3,
      code: `text = "Python_Program_2026"\nresult = ""\nfor i in range(len(text)):\n    if text[i] != "${ch51}" and i % 2 == 0:\n        result = result + text[i]\nprint(result)`,
      questionText: 'מה מבצע קטע הקוד שלעיל?',
      options: [
        { id: 'a', text: `יוצר ומדפיס מחרוזת חדשה המכילה את כל התווים ב-text שאינם האות "${ch51}" או שנמצאים באינדקס זוגי.` },
        { id: 'b', text: `יוצר ומדפיס מחרוזת חדשה המכילה רק את התווים ב-text שאינם האות "${ch51}" וגם נמצאים באינדקס זוגי.` },
        { id: 'c', text: `סופר ומדפיס כמה תווים במחרוזת text שווים לאות "${ch51}" ונמצאים באינדקס זוגי.` },
        { id: 'd', text: `מוחק מהמחרוזת text את כל התווים שבאינדקסים זוגיים ומדפיס את אורך המחרוזת.` }
      ],
      correctOptionId: 'b',
      explanation: `הלולאה עוברת על האינדקסים של המחרוזת text, ומוסיפה למחרוזת result רק תווים שמקיימים את שני התנאים (and): גם שונים מ-"${ch51}" וגם באינדקס זוגי (i % 2 == 0).`
    },
    {
      id: 'g9_q5_2',
      label: 'סעיף 5.2',
      points: 3,
      code: `text = "Hello2026World9"\ndigits = []\ni = 0\nwhile i < len(text):\n    if text[i] >= "0" and text[i] <= "9":\n        digits.append(int(text[i]))\n    i = i + 1\nprint(sum(digits))`,
      questionText: 'מה מבצע קטע הקוד שלעיל?',
      options: [
        { id: 'a', text: 'מדפיס את כמות הספרות שמופיעות בתוך המחרוזת text.' },
        { id: 'b', text: 'יוצר רשימה של כל האותיות במחרוזת ומדפיס את אורכה.' },
        { id: 'c', text: 'אוסף את כל הספרות שמופיעות במחרוזת לרשימת מספרים ומדפיס את סכומן.' },
        { id: 'd', text: 'מחבר את כל התווים במחרוזת למחרוזת אחת חדשה ומדפיס אותה.' }
      ],
      correctOptionId: 'c',
      explanation: 'הלולאה בודקת לכל תו במחרוזת אם הוא ספרה בין "0" ל-"9", ממירה אותו למספר שלם ומחשבת את סכום כל הספרות sum(digits).'
    },
    {
      id: 'g9_q5_3',
      label: 'סעיף 5.3',
      points: 3,
      code: `text = "${ch53A}bc_${ch53B}xy_${ch53A}12_${ch53B}!"\nspecial = ""\nfor i in range(len(text)):\n    if (text[i] == "${ch53A}" or text[i] == "${ch53B}") and i % 2 == 0:\n        special = special + text[i]\nprint(len(special))`,
      questionText: 'מה מבצע קטע הקוד שלעיל?',
      options: [
        { id: 'a', text: `מדפיס את כמות הפעמים שבהן מופיעות האותיות "${ch53A}" או "${ch53B}" במיקומים (אינדקסים) זוגיים במחרוזת text.` },
        { id: 'b', text: `מדפיס את כל התווים במחרוזת text שנמצאים בין האות "${ch53A}" לאות "${ch53B}".` },
        { id: 'c', text: `יוצר מחרוזת של כל התווים האי-זוגיים ומדפיס את התו האחרון שבה.` },
        { id: 'd', text: `מדפיס את כמות התווים במחרוזת שהם גם "${ch53A}" וגם "${ch53B}" באותו מיקום בדיוק.` }
      ],
      correctOptionId: 'a',
      explanation: `התנאי בודק האם התו באינדקס i הוא ("${ch53A}" או "${ch53B}") וגם האינדקס זוגי (i % 2 == 0), משרשר ל-special ומדפיס את אורכה len(special) – כלומר כמות המופעים.`
    }
  ];

  // ====================================================
  // שאלה 6: איתור שגיאות בקוד על מחרוזות (סעיפים 6.1 ו-6.3 הומרו ללולאות על טקסט!)
  // ====================================================
  const endChar63 = ['s', 'n', 't', 'e'][idx];
  const minLen63 = [4, 5, 6, 4][idx];

  const q6Items = [
    {
      id: 'g9_q6_1',
      label: 'סעיף 6.1',
      points: 3,
      description: 'מטרת הקוד: לספור ולהדפיס כמה אותיות גדולות באנגלית (בין "A" ל-"Z" כולל) מופיעות בתוך המחרוזת text.',
      code: `text = "PyThOn_2026!"\ncount = 0\nfor ch in text:\n    if ch >= "A" or ch <= "Z":\n        count = count + 1\nprint(count)`,
      questionText: 'מהי הטעות בקוד?',
      options: [
        { id: 'a', text: 'המשתנה count צריך להתחיל מ-1 ולא מ-0.' },
        { id: 'b', text: 'בתנאי כתוב or במקום and, ולכן כל תו במחרוזת מקיים לפחות אחד מהתנאים ונספר.' },
        { id: 'c', text: 'הלולאה עוברת על האינדקסים במקום על התווים עצמם.' },
        { id: 'd', text: 'פקודת ההדפסה print(count) צריכה להיות בתוך הלולאה.' }
      ],
      correctOptionId: 'b',
      explanation: 'כדי שתו יהיה בין "A" ל-"Z" הוא חייב לקיים גם ch >= "A" וגם ch <= "Z" (כלומר and). שימוש ב-or גורם לכל תו לקיים את התנאי.'
    },
    {
      id: 'g9_q6_2',
      label: 'סעיף 6.2',
      points: 3,
      description: 'מטרת הקוד: לבנות מחרוזת חדשה המכילה רק את התווים של המחרוזת המקורית שאינם רווח (" ").',
      code: `sentence = "I love Python"\nclean = ""\ni = 0\nwhile i < len(sentence):\n    if sentence[i] != " ":\n        clean = clean + sentence[i]\nprint(clean)`,
      questionText: 'מהי הטעות בקוד?',
      options: [
        { id: 'a', text: 'חסרה שורה לקידום המשתנה i בתוך הלולאה (i = i + 1), ולכן תיווצר לולאה אינסופית.' },
        { id: 'b', text: 'התנאי צריך לבדוק שוויון (==) במקום אי-שוויון (!=).' },
        { id: 'c', text: 'המשתנה clean צריך להיות מאותחל כרשימה ריקה [] ולא כמחרוזת ריקה "".' },
        { id: 'd', text: 'תנאי הלולאה צריך להיות i <= len(sentence) כדי לכלול את התו האחרון.' }
      ],
      correctOptionId: 'a',
      explanation: 'בלולאת while המשתנה i נשאר 0 לנצח כי אין פקודה שמקדמת אותו (i = i + 1), ולכן תיווצר לולאה אינסופית.'
    },
    {
      id: 'g9_q6_3',
      label: 'סעיף 6.3',
      points: 3,
      description: `מטרת הקוד: לעבור על תווי המחרוזת text ולבנות מחרוזת חדשה res מתוך התווים שלה, רק אם המחרוזת text מסתיימת באות "${endChar63}" ואורכה לפחות ${minLen63} תווים.`,
      code: `text = "python_class"\nres = ""\nfor ch in text:\n    if text[0] == "${endChar63}" and len(text) > ${minLen63}:\n        res = res + ch\nprint(res)`,
      questionText: 'מהי הטעות בקוד?',
      options: [
        { id: 'a', text: 'במקום res = res + ch היה צריך לכתוב text = text + res.' },
        { id: 'b', text: `נבדק התו הראשון (text[0]) במקום התו האחרון (text[-1]), וגם נבדק > ${minLen63} במקום >= ${minLen63}.` },
        { id: 'c', text: 'הלולאה צריכה להיות לולאת while ולא לולאת for.' },
        { id: 'd', text: 'אי אפשר להפעיל את הפונקציה len(text) על משתנה מסוג מחרוזת.' }
      ],
      correctOptionId: 'b',
      explanation: `בדיקת התו האחרון של המחרוזת נעשית עם text[-1] (ולא text[0] שהוא התו הראשון), ו"לפחות ${minLen63} תווים" פירושו >= ${minLen63} (ולא > ${minLen63}).`
    }
  ];

  // ====================================================
  // שאלה 7: השלמת קוד משולב על התיבה עצמה (10 נק')
  // ====================================================
  const countStudents7 = [6, 8, 5, 10][idx];
  const startLetter7 = ['A', 'B', 'M', 'S'][idx];

  const q7StudentCfg = {
    numberedLines: [
      { line: 1, code: 'students = []' },
      { line: 2, code: 'selected = []' },
      { line: 3, code: `for i in [השלמה 1](${countStudents7}):` },
      { line: 4, code: '    name = input("Enter student name: ")' },
      { line: 5, code: '    students.[השלמה 2](name)' },
      { line: 6, code: 'for s in [השלמה 3]:' },
      { line: 7, code: `    if s[0] == "${startLetter7}" [השלמה 4] len(s) % 2 [השלמה 5] 0:` },
      { line: 8, code: '        selected.append(s)' },
      { line: 9, code: 'print(selected)' },
      { line: 10, code: 'print([השלמה 6](selected))' }
    ],
    blanks: [
      { id: 'b1', number: 1, label: 'השלמה 1', points: 1.67, options: ['range', 'len', 'list', 'input'] },
      { id: 'b2', number: 2, label: 'השלמה 2', points: 1.67, options: ['append', 'insert', 'add', 'pop'] },
      { id: 'b3', number: 3, label: 'השלמה 3', points: 1.67, options: ['students', 'selected', 'name', `range(${countStudents7})`] },
      { id: 'b4', number: 4, label: 'השלמה 4', points: 1.67, options: ['and', 'or', 'not', 'in'] },
      { id: 'b5', number: 5, label: 'השלמה 5', points: 1.67, options: ['==', '!=', '=', '//'] },
      { id: 'b6', number: 6, label: 'השלמה 6', points: 1.67, options: ['len', 'count', 'sum', 'max'] }
    ]
  };

  const q7GradingCfg = {
    blanks: [
      { id: 'b1', number: 1, points: 1.67, acceptedAnswers: ['range'], explanation: `כדי לחזור על הלולאה ${countStudents7} פעמים משתמשים בפונקציה range(${countStudents7}).` },
      { id: 'b2', number: 2, points: 1.67, acceptedAnswers: ['append'], explanation: 'כדי להוסיף את השם שנקלט לסוף הרשימה students משתמשים בפעולה students.append(name).' },
      { id: 'b3', number: 3, points: 1.67, acceptedAnswers: ['students'], explanation: 'הלולאה השנייה עוברת על כל השמות שנאספו ברשימה students.' },
      { id: 'b4', number: 4, points: 1.67, acceptedAnswers: ['and'], explanation: `נדרש שהשם גם יתחיל באות "${startLetter7}" וגם אורכו יהיה זוגי, ולכן האופרטור הלוגי הוא and.` },
      { id: 'b5', number: 5, points: 1.67, acceptedAnswers: ['=='], explanation: 'בדיקת אורך זוגי נעשית על ידי בדיקה ששארית החלוקה ב-2 שווה ל-0: len(s) % 2 == 0.' },
      { id: 'b6', number: 6, points: 1.67, acceptedAnswers: ['len'], explanation: 'כדי להדפיס את כמות השמות שנבחרו ברשימה selected משתמשים בפונקציה len(selected).' }
    ]
  };

  return {
    q1: {
      student: {
        maxBestItems: 6,
        items: q1Items.map((it) => ({
          id: it.id,
          label: it.label,
          points: it.points,
          code: it.code,
          inputs: [
            { name: 'num1', label: 'num1 (מספר שלם)', type: 'int', placeholder: 'num1' },
            { name: 'num2', label: 'num2 (מספר שלם)', type: 'int', placeholder: 'num2' }
          ]
        }))
      },
      grading: {
        maxBestItems: 6,
        items: q1Items.map((it) => ({
          id: it.id,
          points: it.points,
          inputTypes: ['int', 'int'],
          code: it.code,
          sampleYes: it.sampleYes,
          sampleNo: it.sampleNo,
          explanation: it.explanation
        }))
      }
    },
    q2: {
      student: {
        mode: 'io_table',
        maxBestItems: 6,
        items: q2Items.map((it) => ({
          id: it.id,
          label: it.label,
          points: it.points,
          direction: 'input_to_output',
          answerMode: 'options',
          code: it.code,
          options: it.options
        }))
      },
      grading: {
        maxBestItems: 6,
        items: q2Items.map((it) => ({
          id: it.id,
          points: it.points,
          direction: 'input_to_output',
          answerMode: 'options',
          expectedOutput: it.expectedOutput,
          explanation: it.explanation
        }))
      }
    },
    q3: {
      code_snippet: `s1 = "${s1}"\ns2 = "${s2}"`,
      student: {
        mode: 'io_table',
        maxBestItems: 6,
        items: q3Items.map((it) => ({
          id: it.id,
          label: it.label,
          points: it.points,
          direction: 'input_to_output',
          answerMode: 'options',
          code: it.code,
          options: it.options
        }))
      },
      grading: {
        maxBestItems: 6,
        items: q3Items.map((it) => ({
          id: it.id,
          points: it.points,
          direction: 'input_to_output',
          answerMode: 'options',
          expectedOutput: it.expectedOutput,
          explanation: it.explanation
        }))
      }
    },
    q4: {
      student: {
        mode: 'io_table',
        maxBestItems: 6,
        items: q4Items.map((it) => ({
          id: it.id,
          label: it.label,
          points: it.points,
          direction: 'input_to_output',
          answerMode: 'options',
          code: it.code,
          options: it.options
        }))
      },
      grading: {
        maxBestItems: 6,
        items: q4Items.map((it) => ({
          id: it.id,
          points: it.points,
          direction: 'input_to_output',
          answerMode: 'options',
          expectedOutput: it.expectedOutput,
          explanation: it.explanation
        }))
      }
    },
    q5: {
      student: {
        maxBestItems: 3,
        items: q5Items.map((it) => ({
          id: it.id,
          label: it.label,
          points: it.points,
          code: it.code,
          questionText: it.questionText,
          options: it.options
        }))
      },
      grading: {
        maxBestItems: 3,
        items: q5Items.map((it) => ({
          id: it.id,
          points: it.points,
          correctOptionId: it.correctOptionId,
          explanation: it.explanation
        }))
      }
    },
    q6: {
      student: {
        maxBestItems: 3,
        items: q6Items.map((it) => ({
          id: it.id,
          label: it.label,
          points: it.points,
          description: it.description,
          code: it.code,
          questionText: it.questionText,
          options: it.options
        }))
      },
      grading: {
        maxBestItems: 3,
        items: q6Items.map((it) => ({
          id: it.id,
          points: it.points,
          correctOptionId: it.correctOptionId,
          explanation: it.explanation
        }))
      }
    },
    q7: {
      student: q7StudentCfg,
      grading: q7GradingCfg
    }
  };
}

function getGrade9ExamData() {
  const sections = [
    {
      id: 'sec_1_4',
      title: 'חלק א\' – תנאים, לולאות, מחרוזות ורשימות (שאלות 1–4)',
      subtitle: '72 נקודות (18 נקודות לכל שאלה)',
      maxPoints: 72,
      description: 'בכל אחת מהשאלות 1 עד 4 יש לענות על 6 מתוך 8 סעיפים.'
    },
    {
      id: 'sec_5_6',
      title: 'חלק ב\' – הבנת קוד ואיתור שגיאות על מחרוזות (שאלות 5–6)',
      subtitle: '18 נקודות (9 נקודות לכל שאלה)',
      maxPoints: 18,
      description: 'בכל אחת מהשאלות 5 ו-6 יש לענות על כל 3 הסעיפים.'
    },
    {
      id: 'sec_7',
      title: 'חלק ג\' – השלמת קוד משולב (שאלה 7)',
      subtitle: '10 נקודות',
      maxPoints: 10,
      description: 'יש להשלים את כל 6 התיבות המשובצות בתוך שורות הקוד.'
    }
  ];

  const v1 = buildVersionQuestions(1);
  const v2 = buildVersionQuestions(2);
  const v3 = buildVersionQuestions(3);
  const v4 = buildVersionQuestions(4);

  function packVersions(qKey) {
    return {
      student_config: {
        ...v1[qKey].student,
        versions: {
          1: v1[qKey].student,
          2: v2[qKey].student,
          3: v3[qKey].student,
          4: v4[qKey].student
        }
      },
      grading_config: {
        ...v1[qKey].grading,
        versions: {
          1: v1[qKey].grading,
          2: v2[qKey].grading,
          3: v3[qKey].grading,
          4: v4[qKey].grading
        }
      }
    };
  }

  const q1Pack = packVersions('q1');
  const q2Pack = packVersions('q2');
  const q3Pack = packVersions('q3');
  q3Pack.student_config.code_snippets_by_version = {
    1: v1.q3.code_snippet,
    2: v2.q3.code_snippet,
    3: v3.q3.code_snippet,
    4: v4.q3.code_snippet
  };
  const q4Pack = packVersions('q4');
  const q5Pack = packVersions('q5');
  const q6Pack = packVersions('q6');
  const q7Pack = packVersions('q7');

  const questions = [
    {
      section_id: 'sec_1_4',
      order_index: 1,
      question_type: 'input_pair_yes_no',
      title: 'שאלה 1: תנאים וביטויים בוליאניים',
      prompt: 'הסבר השאלה: לפניכם קטעי קוד הקולטים שני מספרים שלמים (num1 ו-num2) ובודקים תנאי לוגי. אם התנאי מתקיים מודפס YES ואם לא מודפס NO. עבור כל סעיף, הזינו דוגמה לשני מספרים שלמים שיגרמו להדפסת YES, ודוגמה לשני מספרים שלמים שיגרמו להדפסת NO.\nדוגמה: עבור התנאי if num1 == num2: הקלט num1=5, num2=5 ידפיס YES, והקלט num1=5, num2=3 ידפיס NO.\nהנחיה וניקוד: יש לענות על 6 מתוך 8 סעיפים. ניקוד מקסימלי לשאלה: 18 נקודות.',
      code_snippet: '',
      points: 18,
      ...q1Pack
    },
    {
      section_id: 'sec_1_4',
      order_index: 2,
      question_type: 'io_table',
      title: 'שאלה 2: לולאות for ו-while',
      prompt: 'הסבר השאלה: לפניכם קטעי קוד הכוללים לולאות for ו-while. עקבו אחר ריצת הלולאה ובחרו את הפלט המדויק שיודפס למסך מתוך 4 האפשרויות.\nדוגמה: הלולאה for i in range(3): print(i, end=" ") תדפיס את המספרים מ-0 עד 2 מופרדים ברווח: 0 1 2.\nהנחיה וניקוד: יש לענות על 6 מתוך 8 סעיפים. ניקוד מקסימלי לשאלה: 18 נקודות.',
      code_snippet: '',
      points: 18,
      ...q2Pack
    },
    {
      section_id: 'sec_1_4',
      order_index: 3,
      question_type: 'io_table',
      title: 'שאלה 3: מחרוזות ופעולות על טקסט',
      prompt: 'הסבר השאלה: בכל סעיף נתונות שתי מחרוזות s1 ו-s2, ומוגדרת מחרוזת חדשה res באמצעות פנייה לאינדקסים וחיתוך מחרוזות (Slicing). בחרו את הערך המדויק של res מתוך 4 האפשרויות.\nדוגמה: עבור s = "ABC", הביטוי s[0] + s[-1] מחבר את התו הראשון והאחרון ולכן שווה ל-"AC".\nהנחיה וניקוד: יש לענות על 6 מתוך 8 סעיפים. ניקוד מקסימלי לשאלה: 18 נקודות.',
      code_snippet: v1.q3.code_snippet,
      points: 18,
      ...q3Pack
    },
    {
      section_id: 'sec_1_4',
      order_index: 4,
      question_type: 'io_table',
      title: 'שאלה 4: רשימות ופעולות בסיסיות',
      prompt: 'הסבר השאלה: לפניכם קטעי קוד המבצעים פעולות בסיסיות על רשימות (גישה לאיברים, חיתוך, חיבור רשימות ושימוש בפעולות מובנות). בחרו את הפלט המדויק שיודפס בכל סעיף מתוך 4 האפשרויות.\nדוגמה: עבור nums = [10, 20], הפקודה print(nums[0] + 5) תדפיס 15.\nהנחיה וניקוד: יש לענות על 6 מתוך 8 סעיפים. ניקוד מקסימלי לשאלה: 18 נקודות.',
      code_snippet: '',
      points: 18,
      ...q4Pack
    },
    {
      section_id: 'sec_5_6',
      order_index: 5,
      question_type: 'multiple_choice',
      title: 'שאלה 5: הבנת קוד משולב על מחרוזות',
      prompt: 'הסבר השאלה: לפניכם 3 קטעי קוד הסורקים מחרוזת (טקסט) באמצעות לולאה ותנאים. קראו כל קטע קוד ובחרו מתוך 4 האפשרויות את המשפט המתאר מה מבצע הקוד.\nדוגמה: לולאה שעוברת על תווי מחרוזת ובודקת if ch == "a": count = count + 1 סופרת כמה פעמים מופיעה האות "a" במחרוזת.\nהנחיה וניקוד: יש לענות על כל 3 הסעיפים. ניקוד מקסימלי לשאלה: 9 נקודות.',
      code_snippet: '',
      points: 9,
      ...q5Pack
    },
    {
      section_id: 'sec_5_6',
      order_index: 6,
      question_type: 'multiple_choice',
      title: 'שאלה 6: איתור שגיאות בקוד על מחרוזות',
      prompt: 'הסבר השאלה: לפניכם 3 קטעי קוד על מחרוזות. מעל כל קטע קוד רשומה המטרה שאותה הקוד אמור לבצע, אך בקוד קיימת טעות לוגית. בחרו מתוך 4 האפשרויות את המשפט המתאר את הטעות בקוד.\nדוגמה: אם רוצים לבדוק שתו נמצא בטווח מסוים (למשל גם גדול מ-"A" וגם קטן מ-"Z") וכותבים or במקום and – התנאי יתקיים עבור כל תו.\nהנחיה וניקוד: יש לענות על כל 3 הסעיפים. ניקוד מקסימלי לשאלה: 9 נקודות.',
      code_snippet: '',
      points: 9,
      ...q6Pack
    },
    {
      section_id: 'sec_7',
      order_index: 7,
      question_type: 'code_completion',
      title: 'שאלה 7: השלמת קוד משולב',
      prompt: 'הסבר השאלה: התוכנית הבאה קולטת שמות של תלמידים לרשימה students, ולאחר מכן עוברת עליה ומוסיפה לרשימה selected רק את השמות שמתחילים באות המבוקשת וגם אורכם זוגי. לבסוף מודפסת הרשימה וכמות השמות שנבחרו. הקליקו על כל אחת מ-6 תיבות [השלמה ▾] בתוך הקוד ובחרו את ההשלמה הנכונה מתוך 4 האפשרויות.\nדוגמה: כדי לחזור על לולאה 6 פעמים משלימים בתיבה for i in [השלמה](6): את המילה range.\nהנחיה וניקוד: יש להשלים את כל 6 התיבות בקוד. ניקוד מקסימלי לשאלה: 10 נקודות.',
      code_snippet: '',
      points: 10,
      ...q7Pack
    }
  ];

  return {
    title: 'פייתון ט מתוקן',
    description: 'מבחן מסכם בשפת Python לכיתה ט\' (4 גרסאות רנדומליות, הסבר במעבר עכבר על פקודות מחרוזות ורשימות, והשלמת קוד ישירות בתוך שורות הקוד) – 100 נקודות.',
    duration_minutes: 45,
    max_violations: 1,
    sections,
    questions
  };
}

module.exports = {
  getGrade9ExamData,
  buildVersionQuestions
};
