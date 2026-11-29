/**
 * פייתון ט מתוקן (100 נקודות, 7 שאלות מלאות מתוך קובץ ה-PDF)
 * - שאלות 1–4: עונים על 6 מתוך 8 סעיפים – משקל זהה של 3 נק' לכל סעיף (18 נק' לשאלה, סה"כ 72 נק')
 * - שאלות 5–6: עונים על כל 3 הסעיפים – משקל זהה של 3 נק' לכל סעיף (9 נק' לשאלה, סה"כ 18 נק')
 * - שאלה 7: השלמת קוד משולב על התיבה עצמה בתוך הקוד (4 אפשרויות בכל תיבה, משקל זהה לכל 6 התיבות – סה"כ 10 נק')
 */
function getGrade9ExamData() {
  const sections = [
    {
      id: 'sec_1_4',
      title: 'חלק א\' – תנאים, לולאות, מחרוזות ורשימות (שאלות 1–4)',
      subtitle: '72 נקודות (בכל שאלה: ענו על 6 מתוך 8 סעיפים – 3 נק\' לכל סעיף, 18 נק\' לשאלה)',
      maxPoints: 72,
      description: 'בכל אחת מהשאלות 1 עד 4 יש לענות על 6 מתוך 8 סעיפים (לכל סעיף משקל זהה של 3 נקודות).'
    },
    {
      id: 'sec_5_6',
      title: 'חלק ב\' – הבנת קוד משולב ואיתור שגיאות (שאלות 5–6)',
      subtitle: '18 נקודות (בכל שאלה: ענו על כל 3 הסעיפים – 3 נק\' לכל סעיף, 9 נק\' לשאלה)',
      maxPoints: 18,
      description: 'בכל אחת מהשאלות 5 ו-6 יש לענות על כל 3 הסעיפים (לכל סעיף משקל זהה של 3 נקודות).'
    },
    {
      id: 'sec_7',
      title: 'חלק ג\' – השלמת קוד משולב (שאלה 7 – שאלת חובה)',
      subtitle: '10 נקודות (6 תיבות השלמה בתוך הקוד במשקל זהה)',
      maxPoints: 10,
      description: 'הקליקו על כל אחת מ-6 תיבות ההשלמה המשובצות בתוך הקוד ובחרו את ההשלמה הנכונה מתוך 4 האפשרויות.'
    }
  ];

  // ====================================================
  // שאלה 1: תנאים וביטויים בוליאניים (ענו על 6 מתוך 8 סעיפים – 3 נק' לסעיף, סה"כ 18 נק')
  // ====================================================
  const q1Items = [
    {
      id: 'g9_q1_1',
      label: 'סעיף 1',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 > num2:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=10, num2=5',
      sampleNo: 'num1=5, num2=10',
      explanation: 'התנאי בודק האם num1 גדול ממש מ-num2 (num1 > num2). עבור 10 ו-5 יודפס YES, ועבור 5 ו-10 יודפס NO.'
    },
    {
      id: 'g9_q1_2',
      label: 'סעיף 2',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 + num2 == 20:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=12, num2=8',
      sampleNo: 'num1=10, num2=5',
      explanation: 'התנאי בודק האם סכום שני המספרים שווה בדיוק ל-20 (num1 + num2 == 20).'
    },
    {
      id: 'g9_q1_3',
      label: 'סעיף 3',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 * 2 != num2:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=3, num2=10',
      sampleNo: 'num1=3, num2=6',
      explanation: 'התנאי בודק אי-שוויון: num1 כפול 2 שונה מ-num2. לכן כדי שידפיס NO צריך ש-num2 יהיה בדיוק כפול מ-num1 (למשל num1=3, num2=6).'
    },
    {
      id: 'g9_q1_4',
      label: 'סעיף 4',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 - num2 >= 5:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=10, num2=4',
      sampleNo: 'num1=6, num2=4',
      explanation: 'התנאי בודק האם ההפרש num1 פחות num2 הוא לפחות 5 (גדול או שווה ל-5).'
    },
    {
      id: 'g9_q1_5',
      label: 'סעיף 5',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 % 2 == 0 and num2 > 10:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=4, num2=12',
      sampleNo: 'num1=3, num2=12',
      explanation: 'כדי שידפיס YES שני התנאים חייבים להתקיים: num1 חייב להיות זוגי (num1 % 2 == 0) וגם num2 חייב להיות גדול מ-10.'
    },
    {
      id: 'g9_q1_6',
      label: 'סעיף 6',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif num1 // 10 == 3 or num2 % 10 == 3:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=35, num2=10',
      sampleNo: 'num1=25, num2=14',
      explanation: 'מספיק שאחד התנאים יתקיים: או שספרת העשרות של num1 (בחלוקה שלמה ב-10) היא 3 (למשל 30–39), או שספרת האחדות של num2 היא 3 (למשל 13, 23).'
    },
    {
      id: 'g9_q1_7',
      label: 'סעיף 7',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif (num1 + num2) % 5 == 0 and num1 != num2:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=2, num2=3',
      sampleNo: 'num1=5, num2=5',
      explanation: 'כדי שידפיס YES סכום המספרים צריך להתחלק ב-5 ללא שארית ((num1 + num2) % 5 == 0) וגם אסור שהמספרים יהיו שווים זה לזה (num1 != num2).'
    },
    {
      id: 'g9_q1_8',
      label: 'סעיף 8',
      points: 3,
      code: `num1 = int(input())\nnum2 = int(input())\nif (num1 % 3 == 0 or num2 // 2 == 4) and num1 > 0:\n    print("YES")\nelse:\n    print("NO")`,
      sampleYes: 'num1=6, num2=1',
      sampleNo: 'num1=-3, num2=8',
      explanation: 'כדי שידפיס YES חייב להתקיים ש-num1 חיובי (num1 > 0) ובנוסף או ש-num1 מתחלק ב-3 או ש-num2 // 2 == 4 (כלומר num2 הוא 8 או 9).'
    }
  ];

  // ====================================================
  // שאלה 2: לולאות for ו-while (ענו על 6 מתוך 8 סעיפים – 3 נק' לסעיף, סה"כ 18 נק')
  // ====================================================
  const q2Items = [
    {
      id: 'g9_q2_1',
      label: 'סעיף 1',
      points: 3,
      code: `for i in range(4):\n    print(i, end=" ")`,
      options: ['1 2 3 4', '0 1 2 3', '0 1 2 3 4', '1 2 3'],
      expectedOutput: '0 1 2 3',
      explanation: 'הפונקציה range(4) מייצרת את המספרים מ-0 ועד 3 (לא כולל 4): 0 1 2 3.'
    },
    {
      id: 'g9_q2_2',
      label: 'סעיף 2',
      points: 3,
      code: `for i in range(2, 6):\n    print(i * 2, end=" ")`,
      options: ['4 6 8 10 12', '2 4 6 8 10', '4 6 8 10', '2 3 4 5'],
      expectedOutput: '4 6 8 10',
      explanation: 'הלולאה עוברת על i = 2, 3, 4, 5 (לא כולל 6) ומדפיסה את i * 2, כלומר: 4 6 8 10.'
    },
    {
      id: 'g9_q2_3',
      label: 'סעיף 3',
      points: 3,
      code: `x = 1\nwhile x <= 4:\n    print(x, end=" ")\n    x = x + 1`,
      options: ['1 2 3', '1 2 3 4', '2 3 4 5', '0 1 2 3 4'],
      expectedOutput: '1 2 3 4',
      explanation: 'המשתנה x מתחיל מ-1 ורץ כל עוד x <= 4 (כולל 4), ולכן מודפסים: 1 2 3 4.'
    },
    {
      id: 'g9_q2_4',
      label: 'סעיף 4',
      points: 3,
      code: `for i in range(1, 10, 3):\n    print(i, end=" ")`,
      options: ['1 4 7 10', '1 3 6 9', '1 4 7', '3 6 9'],
      expectedOutput: '1 4 7',
      explanation: 'range(1, 10, 3) מתחיל ב-1 וקופץ ב-3 כל עוד המספר קטן מ-10 (10 אינו נכלל): 1, 4, 7.'
    },
    {
      id: 'g9_q2_5',
      label: 'סעיף 5',
      points: 3,
      code: `for i in range(10, 2, -2):\n    print(i, end=" ")`,
      options: ['10 8 6 4 2', '10 8 6 4', '8 6 4 2', '10 9 8 7 6 5 4 3'],
      expectedOutput: '10 8 6 4',
      explanation: 'range(10, 2, -2) יורד מ-10 בקפיצות של 2- ועוצר לפני 2 (2 אינו נכלל): 10 8 6 4.'
    },
    {
      id: 'g9_q2_6',
      label: 'סעיף 6',
      points: 3,
      code: `total = 0\nfor i in range(1, 6, 2):\n    total = total + i\nprint(total)`,
      options: ['9', '15', '6', '12'],
      expectedOutput: '9',
      explanation: 'הערכים ב-range(1, 6, 2) הם 1, 3, 5. סכומם בתוך total הוא 1 + 3 + 5 = 9.'
    },
    {
      id: 'g9_q2_7',
      label: 'סעיף 7',
      points: 3,
      code: `n = 15\nwhile n > 3:\n    print(n, end=" ")\n    n = n - 4`,
      options: ['15 11 7 3', '11 7 3', '15 11 7', '15 12 9 6'],
      expectedOutput: '15 11 7',
      explanation: 'n מודפס ואז קטן ב-4: 15, אחר כך 11, אחר כך 7. כש-n הופך ל-3 התנאי n > 3 אינו מתקיים והלולאה מסתיימת.'
    },
    {
      id: 'g9_q2_8',
      label: 'סעיף 8',
      points: 3,
      code: `count = 0\nnum = 2\nwhile num < 20:\n    num = num * 2\n    count = count + 1\nprint(count, num)`,
      options: ['3 16', '4 32', '4 16', '5 32'],
      expectedOutput: '4 32',
      explanation: 'num מוכפל ב-2 בכל סיבוב: 2->4 (count=1), 4->8 (count=2), 8->16 (count=3), 16->32 (count=4). ב-32 התנאי num < 20 נעצר ומודפס: 4 32.'
    }
  ];

  // ====================================================
  // שאלה 3: מחרוזות ופעולות על טקסט (ענו על 6 מתוך 8 סעיפים – 3 נק' לסעיף, סה"כ 18 נק')
  // ====================================================
  const q3Items = [
    {
      id: 'g9_q3_1',
      label: 'סעיף 1',
      points: 3,
      code: `s1 = "PYTHON"\ns2 = "PROGRAM"\nres = s1[0] + s2[3]\nprint(res)`,
      options: ['"PG"', '"YR"', '"PO"', '"YG"'],
      expectedOutput: '"PG"',
      explanation: 's1[0] הוא התו הראשון ב-"PYTHON" (\'P\'), ו-s2[3] הוא התו באינדקס 3 ב-"PROGRAM" (\'G\'). חיבורם נותן "PG".'
    },
    {
      id: 'g9_q3_2',
      label: 'סעיף 2',
      points: 3,
      code: `s1 = "PYTHON"\ns2 = "PROGRAM"\nres = s1[2] + s2[0] + s1[5]\nprint(res)`,
      options: ['"YPN"', '"TPN"', '"TRO"', '"HPO"'],
      expectedOutput: '"TPN"',
      explanation: 's1[2] הוא \'T\', s2[0] הוא \'P\', ו-s1[5] הוא \'N\'. יחד: "TPN".'
    },
    {
      id: 'g9_q3_3',
      label: 'סעיף 3',
      points: 3,
      code: `s1 = "PYTHON"\ns2 = "PROGRAM"\nres = s1[-1] + s2[-2]\nprint(res)`,
      options: ['"NM"', '"OA"', '"NA"', '"OM"'],
      expectedOutput: '"NA"',
      explanation: 's1[-1] הוא התו האחרון ב-"PYTHON" (\'N\'), ו-s2[-2] הוא התו הלפני-אחרון ב-"PROGRAM" (\'A\'). יחד: "NA".'
    },
    {
      id: 'g9_q3_4',
      label: 'סעיף 4',
      points: 3,
      code: `s1 = "PYTHON"\ns2 = "PROGRAM"\nres = s1[1:4]\nprint(res)`,
      options: ['"YTHO"', '"PYTH"', '"YTH"', '"THO"'],
      expectedOutput: '"YTH"',
      explanation: 'החיתוך s1[1:4] לוקח את התווים באינדקסים 1, 2, 3 מתוך "PYTHON", כלומר "YTH".'
    },
    {
      id: 'g9_q3_5',
      label: 'סעיף 5',
      points: 3,
      code: `s1 = "PYTHON"\ns2 = "PROGRAM"\nres = s1[:2] + s2[4:]\nprint(res)`,
      options: ['"PYRAM"', '"PYGRAM"', '"PYTRAM"', '"PGRAM"'],
      expectedOutput: '"PYRAM"',
      explanation: 's1[:2] הוא "PY", ואילו s2[4:] מאינדקס 4 עד הסוף ב-"PROGRAM" הוא "RAM". חיבורם: "PYRAM".'
    },
    {
      id: 'g9_q3_6',
      label: 'סעיף 6',
      points: 3,
      code: `s1 = "PYTHON"\ns2 = "PROGRAM"\nres = s2[1:5:2] + s1[0]\nprint(res)`,
      options: ['"RGP"', '"ROP"', '"PGR"', '"OGP"'],
      expectedOutput: '"RGP"',
      explanation: 'החיתוך s2[1:5:2] לוקח את אינדקסים 1 ו-3 ב-"PROGRAM" כלומר "RG", ומוסיף את s1[0] שהוא "P" -> "RGP".'
    },
    {
      id: 'g9_q3_7',
      label: 'סעיף 7',
      points: 3,
      code: `s1 = "PYTHON"\ns2 = "PROGRAM"\nres = s1[::-1][:3]\nprint(res)`,
      options: ['"PYT"', '"NOH"', '"HON"', '"NOHT"'],
      expectedOutput: '"NOH"',
      explanation: 's1[::-1] הופך את "PYTHON" ל-"NOHTYP", ואז [:3] לוקח את 3 התווים הראשונים: "NOH".'
    },
    {
      id: 'g9_q3_8',
      label: 'סעיף 8',
      points: 3,
      code: `s1 = "PYTHON"\ns2 = "PROGRAM"\nres = s2[len(s1) - 2] + s1[len(s2) - 4]\nprint(res)`,
      options: ['"AO"', '"RH"', '"AH"', '"GO"'],
      expectedOutput: '"RH"',
      explanation: 'אורך s1 הוא 6 ולכן s2[6 - 2] = s2[4] = \'R\'. אורך s2 הוא 7 ולכן s1[7 - 4] = s1[3] = \'H\'. חיבורם: "RH".'
    }
  ];

  // ====================================================
  // שאלה 4: רשימות ופעולות בסיסיות (ענו על 6 מתוך 8 סעיפים – 3 נק' לסעיף, סה"כ 18 נק')
  // ====================================================
  const q4Items = [
    {
      id: 'g9_q4_1',
      label: 'סעיף 1',
      points: 3,
      code: `nums = [10, 20, 30, 40]\nprint(nums[1] + nums[3])`,
      options: ['40', '50', '60', '70'],
      expectedOutput: '60',
      explanation: 'nums[1] הוא 20 ו-nums[3] הוא 40. סכומם: 20 + 40 = 60.'
    },
    {
      id: 'g9_q4_2',
      label: 'סעיף 2',
      points: 3,
      code: `nums = [5, 12, 8, 3]\nnums.append(10)\nprint(len(nums))`,
      options: ['4', '5', '10', '38'],
      expectedOutput: '5',
      explanation: 'ברשימה היו 4 איברים, ולאחר הוספת איבר אחד ב-append(10) אורך הרשימה len(nums) הוא 5.'
    },
    {
      id: 'g9_q4_3',
      label: 'סעיף 3',
      points: 3,
      code: `nums = [4, 7, 2, 9]\nnums[1] = nums[0] * 3\nprint(nums)`,
      options: ['[12, 7, 2, 9]', '[4, 21, 2, 9]', '[4, 12, 2, 9]', '[4, 7, 12, 9]'],
      expectedOutput: '[4, 12, 2, 9]',
      explanation: 'nums[0] * 3 הוא 4 * 3 = 12, והוא מחליף את האיבר שבאינדקס 1 (במקום 7): [4, 12, 2, 9].'
    },
    {
      id: 'g9_q4_4',
      label: 'סעיף 4',
      points: 3,
      code: `a = [1, 2]\nb = [3, 4]\nc = a + b\nprint(c[2])`,
      options: ['2', '3', '4', '[3, 4]'],
      expectedOutput: '3',
      explanation: 'חיבור הרשימות יוצר את הרשימה c = [1, 2, 3, 4]. האיבר באינדקס 2 הוא 3.'
    },
    {
      id: 'g9_q4_5',
      label: 'סעיף 5',
      points: 3,
      code: `nums = [10, 20, 30, 40]\nnums.insert(1, 15)\nnums.pop()\nprint(nums)`,
      options: ['[15, 20, 30, 40]', '[10, 15, 20, 30]', '[10, 20, 15, 30]', '[10, 15, 30, 40]'],
      expectedOutput: '[10, 15, 20, 30]',
      explanation: 'insert(1, 15) מכניס את 15 לאינדקס 1 ([10, 15, 20, 30, 40]), ואז pop() מסיר את האיבר האחרון (40) -> [10, 15, 20, 30].'
    },
    {
      id: 'g9_q4_6',
      label: 'סעיף 6',
      points: 3,
      code: `nums = [6, 2, 8, 4]\nnew_list = [nums[0] + nums[-1], max(nums)]\nprint(new_list)`,
      options: ['[10, 8]', '[8, 8]', '[10, 4]', '[14, 8]'],
      expectedOutput: '[10, 8]',
      explanation: 'nums[0] + nums[-1] הוא 6 + 4 = 10, והערך המקסימלי ברשימה max(nums) הוא 8 -> [10, 8].'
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
      explanation: 'החיתוך nums[1:4] נותן part = [6, 9, 12]. לאחר מכן part[1] מתעדכן ל-6 + 12 = 18, ולכן מודפס [6, 18, 12].'
    }
  ];

  // ====================================================
  // שאלה 5: הבנת קוד משולב (ענו על כל 3 הסעיפים – 3 נק' לסעיף, סה"כ 9 נק')
  // ====================================================
  const q5Items = [
    {
      id: 'g9_q5_1',
      label: 'סעיף 5.1',
      points: 3,
      code: `words = ["apple", "banana", "avocado", "kiwi", "apricot"]\nresult = []\nfor w in words:\n    if w[0] == "a" and len(w) > 5:\n        result.append(w)\nprint(result)`,
      questionText: 'מה מבצע קטע הקוד שלעיל?',
      options: [
        { id: 'a', text: 'יוצר ומדפיס רשימה חדשה המכילה את כל המילים שמתחילות באות "a" או שאורכן גדול מ-5 תווים.' },
        { id: 'b', text: 'יוצר ומדפיס רשימה חדשה המכילה רק את המילים שמתחילות באות "a" וגם אורכן גדול מ-5 תווים.' },
        { id: 'c', text: 'סופר ומדפיס כמה מילים ברשימה מתחילות באות "a" ואורכן לפחות 5 תווים.' },
        { id: 'd', text: 'מוחק מהרשימה המקורית את כל המילים שמתחילות באות "a" ואורכן קטן מ-5 תווים.' }
      ],
      correctOptionId: 'b',
      explanation: 'התנאי משתמש ב-and: גם w[0] == "a" (מתחילה ב-"a") וגם len(w) > 5 (אורכה גדול מ-5), ומוסיף אותן לרשימה חדשה result.'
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
      explanation: 'הלולאה בודקת לכל תו אם הוא ספרה בין "0" ל-"9", ממירה אותו למספר שלם ב-int() ומוסיפה לרשימה digits, ובסוף מדפיסה את סכום האיברים sum(digits).'
    },
    {
      id: 'g9_q5_3',
      label: 'סעיף 5.3',
      points: 3,
      code: `grades = [85, 92, 48, 100, 55, 76]\nspecial = []\nfor g in grades:\n    if (g >= 90 or g < 60) and g % 2 == 0:\n        special.append(g)\nprint(len(special))`,
      questionText: 'מה מבצע קטע הקוד שלעיל?',
      options: [
        { id: 'a', text: 'מדפיס את כמות הציונים הזוגיים שהם מעל 90 (כולל) או מתחת ל-60.' },
        { id: 'b', text: 'מדפיס את ממוצע הציונים הזוגיים שנמצאים בין 60 ל-90.' },
        { id: 'c', text: 'יוצר רשימה של כל הציונים האי-זוגיים ומדפיס את הציון הגבוה ביותר.' },
        { id: 'd', text: 'מדפיס את כמות הציונים שהם גם מעל 90 וגם מתחת ל-60 וגם זוגיים.' }
      ],
      correctOptionId: 'a',
      explanation: 'התנאי בודק שהציון הוא (90 ומעלה או מתחת ל-60) וגם זוגי (g % 2 == 0), מוסיף לרשימה special ומדפיס את כמות האיברים בה len(special).'
    }
  ];

  // ====================================================
  // שאלה 6: איתור שגיאות בקוד (ענו על כל 3 הסעיפים – 3 נק' לסעיף, סה"כ 9 נק')
  // ====================================================
  const q6Items = [
    {
      id: 'g9_q6_1',
      label: 'סעיף 6.1',
      points: 3,
      description: 'מטרת הקוד: לספור ולהדפיס כמה מספרים ברשימה הם דו-ספרתיים (בין 10 ל-99 כולל).',
      code: `numbers = [5, 12, 104, 45, 99, 8]\ncount = 0\nfor num in numbers:\n    if num >= 10 or num <= 99:\n        count = count + 1\nprint(count)`,
      questionText: 'מהי הטעות בקוד?',
      options: [
        { id: 'a', text: 'המשתנה count צריך להתחיל מ-1 ולא מ-0.' },
        { id: 'b', text: 'בתנאי כתוב or במקום and, ולכן כל מספר ברשימה מקיים את התנאי.' },
        { id: 'c', text: 'הלולאה עוברת על האינדקסים במקום על האיברים עצמם.' },
        { id: 'd', text: 'פקודת ההדפסה print(count) צריכה להיות בתוך הלולאה.' }
      ],
      correctOptionId: 'b',
      explanation: 'כדי שמספר יהיה בטווח שבין 10 ל-99 הוא חייב לקיים גם num >= 10 וגם num <= 99 (כלומר and). שימוש ב-or גורם לכל מספר לקיים לפחות אחד מהתנאים.'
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
      explanation: 'בלולאת while המשתנה i נשאר 0 לנצח כי אין פקודה שמקדמת אותו (i = i + 1), ולכן הלולאה היא אינסופית.'
    },
    {
      id: 'g9_q6_3',
      label: 'סעיף 6.3',
      points: 3,
      description: 'מטרת הקוד: להוסיף לרשימה res את כל המילים שמסתיימות באות "s" ואורכן לפחות 4 תווים.',
      code: `items = ["dogs", "cat", "books", "bus", "pens"]\nres = []\nfor item in items:\n    if item[0] == "s" and len(item) > 4:\n        res.append(item)\nprint(res)`,
      questionText: 'מהי הטעות בקוד?',
      options: [
        { id: 'a', text: 'במקום res.append(item) היה צריך לכתוב items.append(res).' },
        { id: 'b', text: 'נבדק התו הראשון (item[0]) במקום האחרון (item[-1]), וגם נבדק > 4 במקום >= 4.' },
        { id: 'c', text: 'הלולאה צריכה להיות לולאת while ולא לולאת for.' },
        { id: 'd', text: 'המשתנה item הוא מספר שלם ולכן אי אפשר לבדוק עליו len(item).' }
      ],
      correctOptionId: 'b',
      explanation: 'בדיקת התו האחרון במחרוזת נעשית עם item[-1] (ולא item[0] שהוא התו הראשון), ו"לפחות 4 תווים" פירושו >= 4 (ולא > 4).'
    }
  ];

  const questions = [
    // שאלה 1: 6 מתוך 8 סעיפים – 3 נק' לסעיף = 18 נק'
    {
      section_id: 'sec_1_4',
      order_index: 1,
      question_type: 'input_pair_yes_no',
      title: 'שאלה 1: תנאים וביטויים בוליאניים (ענו על 6 מתוך 8 סעיפים – 3 נק\' לסעיף, סה"כ 18 נק\')',
      prompt: 'לפניכם טבלה שבכל שורה בה מופיע קטע קוד עם תנאי. אם התנאי מתקיים יודפס YES ואם לא יודפס NO.\nענו על 6 מתוך 8 הסעיפים (3 נק\' לכל סעיף): רשמו דוגמה למספרים שלמים עבור num1 ו-num2 שיגרמו להדפסת YES, ודוגמה למספרים שלמים שיגרמו להדפסת NO.',
      code_snippet: '',
      points: 18,
      student_config: {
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
      grading_config: {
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

    // שאלה 2: 6 מתוך 8 סעיפים – 3 נק' לסעיף = 18 נק'
    {
      section_id: 'sec_1_4',
      order_index: 2,
      question_type: 'io_table',
      title: 'שאלה 2: לולאות for ו-while (ענו על 6 מתוך 8 סעיפים – 3 נק\' לסעיף, סה"כ 18 נק\')',
      prompt: 'לפניכם 8 קטעי קוד הכוללים לולאות. ענו על 6 מתוך 8 הסעיפים (3 נק\' לכל סעיף) ובחרו את התשובה הנכונה מתוך 4 האפשרויות המתארת את הפלט המדויק שיודפס למסך.',
      code_snippet: '',
      points: 18,
      student_config: {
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
      grading_config: {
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

    // שאלה 3: 6 מתוך 8 סעיפים – 3 נק' לסעיף = 18 נק'
    {
      section_id: 'sec_1_4',
      order_index: 3,
      question_type: 'io_table',
      title: 'שאלה 3: מחרוזות ופעולות על טקסט (ענו על 6 מתוך 8 סעיפים – 3 נק\' לסעיף, סה"כ 18 נק\')',
      prompt: 'נתונות שתי המחרוזות: s1 = "PYTHON", s2 = "PROGRAM".\nלפניכם טבלה שבה בכל שורה מוגדרת מחרוזת חדשה res. ענו על 6 מתוך 8 הסעיפים (3 נק\' לכל סעיף) ובחרו את הערך המדויק של res מתוך 4 האפשרויות.',
      code_snippet: `s1 = "PYTHON"\ns2 = "PROGRAM"`,
      points: 18,
      student_config: {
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
      grading_config: {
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

    // שאלה 4: 6 מתוך 8 סעיפים – 3 נק' לסעיף = 18 נק'
    {
      section_id: 'sec_1_4',
      order_index: 4,
      question_type: 'io_table',
      title: 'שאלה 4: רשימות ופעולות בסיסיות (ענו על 6 מתוך 8 סעיפים – 3 נק\' לסעיף, סה"כ 18 נק\')',
      prompt: 'לפניכם 8 קטעי קוד המבצעים פעולות בסיסיות ואריתמטיות על רשימות (ללא לולאות). ענו על 6 מתוך 8 הסעיפים (3 נק\' לכל סעיף) ובחרו את התשובה הנכונה שתודפס מתוך 4 האפשרויות.',
      code_snippet: '',
      points: 18,
      student_config: {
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
      grading_config: {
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

    // שאלה 5: כל 3 הסעיפים – 3 נק' לסעיף = 9 נק'
    {
      section_id: 'sec_5_6',
      order_index: 5,
      question_type: 'multiple_choice',
      title: 'שאלה 5: הבנת קוד משולב (ענו על כל 3 הסעיפים – 3 נק\' לסעיף, סה"כ 9 נק\')',
      prompt: 'לפניכם 3 קטעי קוד מלאים המשלבים לולאות, מחרוזות, תנאים מורכבים ורשימות. ענו על כל 3 הסעיפים (3 נק\' לכל סעיף) ובחרו את התשובה הנכונה מתוך 4 האפשרויות.',
      code_snippet: '',
      points: 9,
      student_config: {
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
      grading_config: {
        maxBestItems: 3,
        items: q5Items.map((it) => ({
          id: it.id,
          points: it.points,
          correctOptionId: it.correctOptionId,
          explanation: it.explanation
        }))
      }
    },

    // שאלה 6: כל 3 הסעיפים – 3 נק' לסעיף = 9 נק'
    {
      section_id: 'sec_5_6',
      order_index: 6,
      question_type: 'multiple_choice',
      title: 'שאלה 6: איתור שגיאות בקוד (ענו על כל 3 הסעיפים – 3 נק\' לסעיף, סה"כ 9 נק\')',
      prompt: 'לפניכם 3 קטעי קוד. מעל כל קטע קוד רשומה המטרה שאותה הקוד אמור לבצע, אך בקוד קיימת טעות לוגית או תחבירית. ענו על כל 3 הסעיפים (3 נק\' לכל סעיף) ובחרו את התשובה המתארת את הטעות בקוד מתוך 4 האפשרויות.',
      code_snippet: '',
      points: 9,
      student_config: {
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
      grading_config: {
        maxBestItems: 3,
        items: q6Items.map((it) => ({
          id: it.id,
          points: it.points,
          correctOptionId: it.correctOptionId,
          explanation: it.explanation
        }))
      }
    },

    // שאלה 7: השלמת קוד משולב על התיבה עצמה (4 אפשרויות בכל תיבה – 10 נק')
    {
      section_id: 'sec_7',
      order_index: 7,
      question_type: 'code_completion',
      title: 'שאלה 7: השלמת קוד משולב (שאלת חובה – 10 נק\')',
      prompt: 'התוכנית הבאה קולטת שמות של 6 תלמידים ומכניסה אותם לרשימה. לאחר מכן, התוכנית עוברת על הרשימה ומוסיפה לרשימה חדשה בשם selected רק את השמות שמתחילים באות "A" וגם אורכם זוגי. לבסוף התוכנית מדפיסה את רשימת השמות שנבחרו ואת כמותם.\nהקליקו על כל אחת מ-6 תיבות ההשלמה המשובצות בתוך הקוד ובחרו את ההשלמה הנכונה מתוך 4 האפשרויות.',
      code_snippet: '',
      points: 10,
      student_config: {
        numberedLines: [
          { line: 1, code: 'students = []' },
          { line: 2, code: 'selected = []' },
          { line: 3, code: 'for i in [השלמה 1](6):' },
          { line: 4, code: '    name = input("Enter student name: ")' },
          { line: 5, code: '    students.[השלמה 2](name)' },
          { line: 6, code: 'for s in [השלמה 3]:' },
          { line: 7, code: '    if s[0] == "A" [השלמה 4] len(s) % 2 [השלמה 5] 0:' },
          { line: 8, code: '        selected.append(s)' },
          { line: 9, code: 'print(selected)' },
          { line: 10, code: 'print([השלמה 6](selected))' }
        ],
        blanks: [
          {
            id: 'b1',
            number: 1,
            label: 'השלמה 1',
            points: 1.67,
            options: ['range', 'len', 'list', 'input']
          },
          {
            id: 'b2',
            number: 2,
            label: 'השלמה 2',
            points: 1.67,
            options: ['append', 'insert', 'add', 'pop']
          },
          {
            id: 'b3',
            number: 3,
            label: 'השלמה 3',
            points: 1.67,
            options: ['students', 'selected', 'name', 'range(6)']
          },
          {
            id: 'b4',
            number: 4,
            label: 'השלמה 4',
            points: 1.67,
            options: ['and', 'or', 'not', 'in']
          },
          {
            id: 'b5',
            number: 5,
            label: 'השלמה 5',
            points: 1.67,
            options: ['==', '!=', '=', '//']
          },
          {
            id: 'b6',
            number: 6,
            label: 'השלמה 6',
            points: 1.67,
            options: ['len', 'count', 'sum', 'max']
          }
        ]
      },
      grading_config: {
        blanks: [
          {
            id: 'b1',
            number: 1,
            points: 1.67,
            acceptedAnswers: ['range'],
            explanation: 'כדי לחזור על הלולאה 6 פעמים משתמשים בפונקציה range(6).'
          },
          {
            id: 'b2',
            number: 2,
            points: 1.67,
            acceptedAnswers: ['append'],
            explanation: 'כדי להוסיף את השם שנקלט לסוף הרשימה students משתמשים בפעולה students.append(name).'
          },
          {
            id: 'b3',
            number: 3,
            points: 1.67,
            acceptedAnswers: ['students'],
            explanation: 'הלולאה השנייה עוברת על כל השמות שברשימה students.'
          },
          {
            id: 'b4',
            number: 4,
            points: 1.67,
            acceptedAnswers: ['and'],
            explanation: 'נדרש שהשם גם יתחיל באות "A" וגם אורכו יהיה זוגי, ולכן האופרטור הלוגי הוא and.'
          },
          {
            id: 'b5',
            number: 5,
            points: 1.67,
            acceptedAnswers: ['=='],
            explanation: 'בדיקת אורך זוגי נעשית על ידי בדיקה ששארית החלוקה ב-2 שווה ל-0: len(s) % 2 == 0.'
          },
          {
            id: 'b6',
            number: 6,
            points: 1.67,
            acceptedAnswers: ['len'],
            explanation: 'כדי להדפיס את כמות השמות שנבחרו ברשימה selected משתמשים בפונקציה len(selected).'
          }
        ]
      }
    }
  ];

  return {
    title: 'פייתון ט מתוקן',
    description: 'מבחן מסכם בשפת Python לכיתה ט\' (שאלות 1–4: בחירה של 6 מתוך 8 סעיפים, שאלות 5–6: כל 3 הסעיפים, משקל זהה של 3 נק\' לכל סעיף, ושאלה 7: השלמת קוד מתוך 4 אפשרויות על התיבה עצמה) – 100 נקודות.',
    duration_minutes: 45,
    max_violations: 1,
    sections,
    questions
  };
}

module.exports = {
  getGrade9ExamData
};
