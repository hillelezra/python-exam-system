const { db, initDb } = require('./database');
const { getGrade9ExamData } = require('./seedGrade9Exam');

function getDefaultExamData() {
  const sections = [
    {
      id: 'part_a',
      title: "חלק א' – רמה נמוכה",
      subtitle: '55 נקודות – עד 55%',
      maxPoints: 55,
      description: 'הבנת תנאים לוגיים, קלט/פלט בסיסי ופעולות רצף על מחרוזות ורשימות.'
    },
    {
      id: 'part_b',
      title: "חלק ב' – רמה בינונית",
      subtitle: '15 נקודות – עד 70%',
      maxPoints: 15,
      description: 'מעקב מדויק אחרי לולאות for ו-while, תנאים ומניפולציות על מחרוזות.'
    },
    {
      id: 'part_c',
      title: "חלק ג' – רמה גבוהה",
      subtitle: '20 נקודות – עד 90%',
      maxPoints: 20,
      description: 'מעקב משולב והבנת אלגוריתם, איתור שגיאות לוגיות בקוד ובחירת התיקון הנכון.'
    },
    {
      id: 'part_d',
      title: "חלק ד' – רמת אתגר לציון 100",
      subtitle: '10 נקודות – עד 100%',
      maxPoints: 10,
      description: 'השלמת קוד לאלגוריתם פירוק מחרוזת למקטעים וחיבורם מחדש.'
    }
  ];

  const questions = [
    // חלק א' - שאלה 1 (25 נקודות)
    {
      section_id: 'part_a',
      order_index: 1,
      question_type: 'input_pair_yes_no',
      title: 'שאלה 1 – קלטים להדפסת Yes ו-No (בחירה: ענו על 3 מתוך 5 סעיפים – סה"כ 25 נקודות)',
      prompt: 'לפניכם 5 קטעי קוד בפייתון. ענו על 3 מתוך 5 הסעיפים (שני שליש מעוגל כלפי מטה – 8.33 נק\' לכל סעיף נבחר): עבור כל קטע קוד, הזינו בטבלה קלט תקין שיגרום לתוכנית להדפיס "Yes", וקלט תקין שיגרום לתוכנית להדפיס "No".',
      code_snippet: '',
      points: 25,
      student_config: {
        maxBestItems: 3,
        items: [
          {
            id: 'q1_1',
            label: 'סעיף 1',
            points: 5,
            code: `num1 = int(input())\nnum2 = int(input())\nif num1 > 5 and num2 % 3 == 1:\n    print("Yes")\nelse:\n    print("No")`,
            inputs: [
              { name: 'num1', label: 'num1 (מספר שלם)', type: 'int', placeholder: 'למשל: 6' },
              { name: 'num2', label: 'num2 (מספר שלם)', type: 'int', placeholder: 'למשל: 4' }
            ]
          },
          {
            id: 'q1_2',
            label: 'סעיף 2',
            points: 5,
            code: `num1 = int(input())\nnum2 = int(input())\nif (num1 > 0 and num2 // 3 == 0) or (num2 // num1 == 0):\n    print("Yes")\nelse:\n    print("No")`,
            inputs: [
              { name: 'num1', label: 'num1 (מספר שלם, שונה מ-0)', type: 'int', placeholder: 'num1' },
              { name: 'num2', label: 'num2 (מספר שלם)', type: 'int', placeholder: 'num2' }
            ]
          },
          {
            id: 'q1_3',
            label: 'סעיף 3',
            points: 5,
            code: `num1 = int(input())\nnum2 = int(input())\nif num1 // 10 == num2 % 10:\n    print("Yes")\nelse:\n    print("No")`,
            inputs: [
              { name: 'num1', label: 'num1 (מספר שלם)', type: 'int', placeholder: 'num1' },
              { name: 'num2', label: 'num2 (מספר שלם)', type: 'int', placeholder: 'num2' }
            ]
          },
          {
            id: 'q1_4',
            label: 'סעיף 4',
            points: 5,
            code: `word = input()\nif len(word) >= 4 and word[0] == word[-1]:\n    print("Yes")\nelse:\n    print("No")`,
            inputs: [
              { name: 'word', label: 'word (מחרוזת)', type: 'str', placeholder: 'הזן מחרוזת...' }
            ]
          },
          {
            id: 'q1_5',
            label: 'סעיף 5',
            points: 5,
            code: `word = input()\nif "a" in word and word.count("a") == len(word) // 2:\n    print("Yes")\nelse:\n    print("No")`,
            inputs: [
              { name: 'word', label: 'word (מחרוזת)', type: 'str', placeholder: 'הזן מחרוזת...' }
            ]
          }
        ]
      },
      grading_config: {
        items: [
          {
            id: 'q1_1',
            points: 5,
            inputTypes: ['int', 'int'],
            code: `num1 = int(input())\nnum2 = int(input())\nif num1 > 5 and num2 % 3 == 1:\n    print("Yes")\nelse:\n    print("No")`,
            sampleYes: 'num1=7, num2=4',
            sampleNo: 'num1=3, num2=4',
            explanation: 'כדי שידפיס Yes צריך שגם num1 יהיה גדול מ-5 (למשל 7) וגם שארית החלוקה של num2 ב-3 תהיה 1 (למשל 4 או 7). כדי שידפיס No מספיק שאחד התנאים לא יתקיים (למשל num1=3).'
          },
          {
            id: 'q1_2',
            points: 5,
            inputTypes: ['int', 'int'],
            code: `num1 = int(input())\nnum2 = int(input())\nif (num1 > 0 and num2 // 3 == 0) or (num2 // num1 == 0):\n    print("Yes")\nelse:\n    print("No")`,
            sampleYes: 'num1=2, num2=1',
            sampleNo: 'num1=2, num2=6',
            explanation: 'כדי שידפיס Yes מספיק ש-(num1 > 0 וגם num2 בין 0 ל-2 כך ש-num2 // 3 == 0) או ש-num2 // num1 == 0. כדי שידפיס No אסור ש-num1 יהיה 0 (אחרת תתרחש שגיאת חלוקה באפס!), וצריך ששני חלקי ה-or יהיו False (למשל num1=2, num2=6 כי 6//3=2 ו-6//2=3).'
          },
          {
            id: 'q1_3',
            points: 5,
            inputTypes: ['int', 'int'],
            code: `num1 = int(input())\nnum2 = int(input())\nif num1 // 10 == num2 % 10:\n    print("Yes")\nelse:\n    print("No")`,
            sampleYes: 'num1=25, num2=12',
            sampleNo: 'num1=35, num2=12',
            explanation: 'הביטוי num1 // 10 מחזיר את num1 ללא ספרת האחדות (במספר דו-ספרתי: ספרת העשרות), והביטוי num2 % 10 מחזיר את ספרת האחדות של num2. ב-num1=25 ו-num2=12 שניהם שווים ל-2 ולכן מודפס Yes.'
          },
          {
            id: 'q1_4',
            points: 5,
            inputTypes: ['str'],
            code: `word = input()\nif len(word) >= 4 and word[0] == word[-1]:\n    print("Yes")\nelse:\n    print("No")`,
            sampleYes: 'abba',
            sampleNo: 'abc',
            explanation: 'התנאי בודק שאורך המחרוזת הוא לפחות 4 תווים (len(word) >= 4) וגם שהתו הראשון שווה לתו האחרון (word[0] == word[-1]), למשל "abba".'
          },
          {
            id: 'q1_5',
            points: 5,
            inputTypes: ['str'],
            code: `word = input()\nif "a" in word and word.count("a") == len(word) // 2:\n    print("Yes")\nelse:\n    print("No")`,
            sampleYes: 'abca',
            sampleNo: 'hello',
            explanation: 'התנאי בודק שהאות "a" מופיעה במחרוזת ומספר המופעים שלה שווה למחצית אורך המחרוזת בחלוקה שלמה (למשל ב-"abca" האורך הוא 4 ויש 2 אותיות a).'
          }
        ]
      }
    },

    // חלק א' - שאלה 2 (30 נקודות - 4 מתוך 6 שורות עם 4 אפשרויות בחירה לכל שורה)
    {
      section_id: 'part_a',
      order_index: 2,
      question_type: 'io_table',
      title: 'שאלה 2 – פלט פקודות רצף על מחרוזות ורשימות (בחירה: ענו על 4 מתוך 6 שורות – 7.5 נק\' לשורה, סה"כ 30 נקודות)',
      prompt: 'נתונים המשתנים ההתחלתיים הבאים. שימו לב: הפקודות בטבלה מתבצעות זו אחר זו ברצף (שינוי ברשימה משפיע על השורות הבאות!). ענו על 4 מתוך 6 השורות ובחרו את הפלט המדויק מתוך 4 האפשרויות.',
      code_snippet: `str1 = "Python"\nstr2 = "Code25"\nlst = ["Hi", "Bye", "Ok"]`,
      points: 30,
      student_config: {
        mode: 'io_table',
        maxBestItems: 4,
        items: [
          {
            id: 'q2_1',
            label: 'שורה 1',
            points: 7.5,
            direction: 'input_to_output',
            answerMode: 'options',
            code: `print(str1[0] + str2[-2:])`,
            options: ['P25', 'Py25', 'PCode', 'n25']
          },
          {
            id: 'q2_2',
            label: 'שורה 2',
            points: 7.5,
            direction: 'input_to_output',
            answerMode: 'options',
            code: `print(str1[1:4] + "-" + str2[::-1])`,
            options: ['yth-52edoC', 'Pyt-52edoC', 'ytho-Code25', 'yth-Code52']
          },
          {
            id: 'q2_3',
            label: 'שורה 3',
            points: 7.5,
            direction: 'input_to_output',
            answerMode: 'options',
            code: `print('o' in str1 and 'z' not in str2)`,
            options: ['True', 'False', 'o in Python', 'Error']
          },
          {
            id: 'q2_4',
            label: 'שורה 4',
            points: 7.5,
            direction: 'input_to_output',
            answerMode: 'options',
            code: `lst.append(str1[:2])\nprint(lst)`,
            options: [
              "['Hi', 'Bye', 'Ok', 'Py']",
              "['Py', 'Hi', 'Bye', 'Ok']",
              "['Hi', 'Bye', 'Ok', 'Pyt']",
              "['Hi', 'Bye', 'Py']"
            ]
          },
          {
            id: 'q2_5',
            label: 'שורה 5',
            points: 7.5,
            direction: 'input_to_output',
            answerMode: 'options',
            code: `x = lst.pop(1)\nlst.insert(0, x)\nprint(lst)`,
            options: [
              "['Bye', 'Hi', 'Ok', 'Py']",
              "['Hi', 'Ok', 'Py', 'Bye']",
              "['Ok', 'Hi', 'Bye', 'Py']",
              "['Bye', 'Ok', 'Py']"
            ]
          },
          {
            id: 'q2_6',
            label: 'שורה 6',
            points: 7.5,
            direction: 'input_to_output',
            answerMode: 'options',
            code: `print(len(lst), str2.isdigit())`,
            options: ['4 False', '4 True', '3 False', '6 True']
          }
        ]
      },
      grading_config: {
        maxBestItems: 4,
        items: [
          {
            id: 'q2_1',
            points: 7.5,
            answerMode: 'options',
            expectedOutput: 'P25',
            acceptedOutputs: ['P25'],
            explanation: 'str1[0] הוא התו הראשון ב-"Python" כלומר "P", ו-str2[-2:] הם שני התווים האחרונים ב-"Code25" כלומר "25". חיבורם נותן P25.'
          },
          {
            id: 'q2_2',
            points: 7.5,
            answerMode: 'options',
            expectedOutput: 'yth-52edoC',
            acceptedOutputs: ['yth-52edoC'],
            explanation: 'str1[1:4] חותך מהאינדקס 1 עד 3 ("yth"), ואילו str2[::-1] הופך את המחרוזת "Code25" ל-"52edoC". יחד עם המקף מתקבל yth-52edoC.'
          },
          {
            id: 'q2_3',
            points: 7.5,
            answerMode: 'options',
            expectedOutput: 'True',
            acceptedOutputs: ['True'],
            explanation: 'התו \'o\' אכן נמצא ב-"Python" (True) והתו \'z\' אינו נמצא ב-"Code25" (True). לכן True and True מחזיר True.'
          },
          {
            id: 'q2_4',
            points: 7.5,
            answerMode: 'options',
            expectedOutput: "['Hi', 'Bye', 'Ok', 'Py']",
            acceptedOutputs: ["['Hi', 'Bye', 'Ok', 'Py']"],
            explanation: 'החיתוך str1[:2] מחזיר את 2 התווים הראשונים של "Python" כלומר \'Py\', והפעולה lst.append מוסיפה אותו לסוף הרשימה.'
          },
          {
            id: 'q2_5',
            points: 7.5,
            answerMode: 'options',
            expectedOutput: "['Bye', 'Hi', 'Ok', 'Py']",
            acceptedOutputs: ["['Bye', 'Hi', 'Ok', 'Py']"],
            explanation: 'הפעולה lst.pop(1) מוציאה את האיבר שבאינדקס 1 (\'Bye\'), ו-lst.insert(0, x) מכניסה אותו לתחילת הרשימה באינדקס 0.'
          },
          {
            id: 'q2_6',
            points: 7.5,
            answerMode: 'options',
            expectedOutput: '4 False',
            acceptedOutputs: ['4 False'],
            explanation: 'אורך הרשימה len(lst) לאחר ההוספה בשורה 4 הוא 4, ו-str2.isdigit() מחזיר False כי "Code25" מכילה גם אותיות ולא רק ספרות.'
          }
        ]
      }
    },

    // חלק ב' - שאלה 3 (15 נקודות - 2 מתוך 3 סעיפים עם 4 אפשרויות בחירה לכל סעיף)
    {
      section_id: 'part_b',
      order_index: 3,
      question_type: 'io_table',
      title: 'שאלה 3 – מעקב אחרי לולאות (בחירה: ענו על 2 מתוך 3 סעיפים – 7.5 נק\' לסעיף, סה"כ 15 נקודות)',
      prompt: 'עקבו אחר קטעי הקוד הבאים. ענו על 2 מתוך 3 הסעיפים (שני שליש – 7.5 נקודות לכל סעיף נבחר) ובחרו את הפלט המדויק מתוך 4 האפשרויות.',
      code_snippet: '',
      points: 15,
      student_config: {
        mode: 'io_table',
        maxBestItems: 2,
        items: [
          {
            id: 'q3_1',
            label: 'סעיף 1',
            points: 7.5,
            direction: 'input_to_output',
            answerMode: 'options',
            code: `for i in range(12, 1, -3):\n    if i % 2 == 0:\n        print(i, end="")`,
            options: ['126', '12963', '1260', '93']
          },
          {
            id: 'q3_2',
            label: 'סעיף 2',
            points: 7.5,
            direction: 'input_to_output',
            answerMode: 'options',
            code: `i = 1\nwhile i < 10:\n    if i % 3 == 1 or i % 4 == 0:\n        print(i, end="")\n    i = i + 2`,
            options: ['17', '179', '13579', '147']
          },
          {
            id: 'q3_3',
            label: 'סעיף 3',
            points: 7.5,
            direction: 'input_to_output',
            answerMode: 'options',
            code: `word = "abcdef"\nres = ""\nfor i in range(len(word)):\n    if i % 2 == 1:\n        res = word[i] + res\nprint(res)`,
            options: ['fdb', 'bdf', 'eca', 'ace']
          }
        ]
      },
      grading_config: {
        maxBestItems: 2,
        items: [
          {
            id: 'q3_1',
            points: 7.5,
            answerMode: 'options',
            expectedOutput: '126',
            acceptedOutputs: ['126'],
            explanation: 'הערכים ב-range(12, 1, -3) הם 12, 9, 6, 3. מתוכם הזוגיים (i % 2 == 0) הם 12 ו-6. בגלל end="" הם מודפסים ברצף באותה שורה: 126.'
          },
          {
            id: 'q3_2',
            points: 7.5,
            answerMode: 'options',
            expectedOutput: '17',
            acceptedOutputs: ['17', '179'],
            explanation: 'המשתנה i עובר על הערכים האי-זוגיים 1, 3, 5, 7, 9. מתוכם 1 ו-7 מקיימים i % 3 == 1.'
          },
          {
            id: 'q3_3',
            points: 7.5,
            answerMode: 'options',
            expectedOutput: 'fdb',
            acceptedOutputs: ['fdb'],
            explanation: 'הלולאה עוברת על האינדקסים האי-זוגיים 1 (\'b\'), 3 (\'d\'), 5 (\'f\'). בכל פעם התו משורשר לפני res (word[i] + res), ולכן הסדר מתהפך ומתקבל fdb.'
          }
        ]
      }
    },

    // חלק ג' - שאלה 4 (10 נקודות - עם 4 אפשרויות בחירה לכל פקודה ולסעיף ב')
    {
      section_id: 'part_c',
      order_index: 4,
      question_type: 'code_trace_and_explain',
      title: 'שאלה 4 – מעקב והבנת אלגוריתם על מחרוזות (10 נקודות)',
      prompt: 'נתון קטע הקוד הממוספר הבא (שורות 1 עד 8). ענו על שני הסעיפים א\' ו-ב\' באמצעות בחירה מתוך 4 האפשרויות:',
      code_snippet: `(1) text = input()\n(2) words = text.strip().lower().split()\n(3) print(len(words))\n(4) words.insert(1, "not")\n(5) new_text = " ".join(words)\n(6) print(new_text)\n(7) raw = "".join(text.lower().split())\n(8) print(raw == raw[::-1])`,
      points: 10,
      student_config: {
        numberedLines: [
          { line: 1, code: 'text = input()' },
          { line: 2, code: 'words = text.strip().lower().split()' },
          { line: 3, code: 'print(len(words))' },
          { line: 4, code: 'words.insert(1, "not")' },
          { line: 5, code: 'new_text = " ".join(words)' },
          { line: 6, code: 'print(new_text)' },
          { line: 7, code: 'raw = "".join(text.lower().split())' },
          { line: 8, code: 'print(raw == raw[::-1])' }
        ],
        traceInputDisplay: '"Madam Im Adam "',
        tracePrompt: 'א. (6 נק\' – 2 נקודות לכל פקודת הדפסה) עבור הקלט "Madam Im Adam ", בחרו מה יודפס בכל אחת מהשורות הבאות:',
        checkpoints: [
          {
            id: 'cp_3',
            label: 'פלט אחרי שורה (3):',
            line: 3,
            points: 2,
            options: ['3', '4', '13', '14']
          },
          {
            id: 'cp_6',
            label: 'פלט אחרי שורה (6):',
            line: 6,
            points: 2,
            options: [
              'madam not im adam',
              'Madam not Im Adam',
              'not madam im adam',
              'madam im not adam'
            ]
          },
          {
            id: 'cp_8',
            label: 'פלט אחרי שורה (8):',
            line: 8,
            points: 2,
            options: ['True', 'False', 'madamimadam', 'Error']
          }
        ],
        explainPrompt: 'ב. (4 נק\') מה בודקות ומדפיסות פקודות (7)–(8) באופן כללי עבור כל מחרוזת text? בחרו את התשובה הנכונה מתוך 4 האפשרויות:',
        explainPoints: 4,
        explainOptions: [
          {
            id: 'opt_pal',
            text: 'הן מסירות רווחים וממירות לאותיות קטנות, ובודקות האם הטקסט הוא פלינדרום (נקרא אותו דבר מההתחלה לסוף ומהסוף להתחלה) – מדפיסות True אם כן ו-False אחרת.'
          },
          {
            id: 'opt_words',
            text: 'הן בודקות האם מספר המילים במשפט הוא זוגי ומדפיסות את המשפט בסדר מילים הפוך.'
          },
          {
            id: 'opt_not',
            text: 'הן בודקות האם המילה "not" מופיעה בתוך המחרוזת המקורית text ומדפיסות True או False.'
          },
          {
            id: 'opt_upper',
            text: 'הן בודקות האם כל האותיות במחרוזת text הן אותיות קטנות מראש ללא רווחים.'
          }
        ]
      },
      grading_config: {
        checkpoints: [
          {
            id: 'cp_3',
            points: 2,
            expectedOutput: '3',
            acceptedOutputs: ['3'],
            explanation: 'המחרוזת "Madam Im Adam " מתפצלת ב-split() לרשימה בת 3 מילים: [\'madam\', \'im\', \'adam\'], ולכן אורכה הוא 3.'
          },
          {
            id: 'cp_6',
            points: 2,
            expectedOutput: 'madam not im adam',
            acceptedOutputs: ['madam not im adam'],
            explanation: 'שורה (4) מכניסה את המילה "not" לאינדקס 1 (אחרי \'madam\'), ושורה (5) מחברת את המילים עם רווח ביניהן באותיות קטנות: madam not im adam.'
          },
          {
            id: 'cp_8',
            points: 2,
            expectedOutput: 'True',
            acceptedOutputs: ['True'],
            explanation: 'ללא רווחים ובאותיות קטנות מתקבלת המחרוזת "madamimadam" שהיא פלינדרום מושלם (שווה להיפוכה raw[::-1]), ולכן מודפס True.'
          }
        ],
        explain: {
          points: 4,
          correctOptionId: 'opt_pal',
          sampleAnswer: 'הן מסירות את כל הרווחים מהמחרוזת וממירות אותה לאותיות קטנות, ואז בודקות האם המחרוזת היא פלינדרום (נקראת אותו דבר משני הכיוונים) ומדפיסות True או False.',
          explanation: 'שורה (7) ממירה את הטקסט לאותיות קטנות ומחברת את כל המילים ללא רווחים כלל, ושורה (8) משווה את המחרוזת להיפוכה (raw[::-1]) כדי לבדוק אם מדובר בפלינדרום.'
        }
      }
    },

    // חלק ג' - שאלה 5 (10 נקודות)
    {
      section_id: 'part_c',
      order_index: 5,
      question_type: 'bug_fix',
      title: 'שאלה 5 – איתור שגיאה לוגית ובחירת התיקון הנכון (10 נקודות)',
      prompt: 'בכל אחד משני הקודים הבאים קיימת שגיאה לוגית שמונעת מהקוד לפעול כמצופה. הצביעו על מספר השורה השגויה ובחרו את האפשרות הנכונה לתיקון הקוד מתוך האפשרויות המוצעות.',
      code_snippet: '',
      points: 10,
      student_config: {
        subQuestions: [
          {
            id: 'q5_a',
            label: 'סעיף א\' – בדיקת פלינדרום ברשימת תווים (6 נקודות)',
            points: 6,
            description: 'קטע הקוד אמור לבדוק אם רשימת התווים lst1 היא פלינדרום ולהדפיס "Palindrome" אם כן, או "Not Palindrome" אחרת. בגלל שגיאה לוגית הקוד תמיד מדפיס "Palindrome". סמנו איזו שורה שגויה ומהו התיקון הנכון:',
            numberedLines: [
              { line: 1, code: 'lst1 = ["a", "b", "c", "a"]' },
              { line: 2, code: 'lst2 = lst1' },
              { line: 3, code: 'lst1.reverse()' },
              { line: 4, code: 'if lst1 == lst2:' },
              { line: 5, code: '    print("Palindrome")' },
              { line: 6, code: 'else:' },
              { line: 7, code: '    print("Not Palindrome")' }
            ],
            fixOptions: [
              { id: 'fix_a1', code: 'lst2 = lst1.copy()  # (או lst2 = lst1[:])' },
              { id: 'fix_a2', code: 'lst2 = lst1.reverse()' },
              { id: 'fix_a3', code: 'if lst1 != lst2:' },
              { id: 'fix_a4', code: 'lst1 = str(lst2)' }
            ]
          },
          {
            id: 'q5_b',
            label: 'סעיף ב\' – הוספה או הסרה של איבר ברשימה nums (4 נקודות)',
            points: 4,
            description: 'קטע הקוד קולט מספר שלם num. אם המספר כבר קיים ברשימה nums יש להסיר אותו, ואם אינו קיים יש להוסיף אותו לסוף הרשימה ולהדפיס את הרשימה. סמנו את השורה השגויה ומהו התיקון הנכון:',
            numberedLines: [
              { line: 1, code: 'nums = [4, 8, 12, 16]' },
              { line: 2, code: 'num = int(input())' },
              { line: 3, code: 'if num in nums:' },
              { line: 4, code: '    nums.append(num)' },
              { line: 5, code: 'else:' },
              { line: 6, code: '    nums.remove(num)' },
              { line: 7, code: 'print(nums)' }
            ],
            fixOptions: [
              { id: 'fix_b1', code: 'החלפת שורה (4) ל-nums.remove(num) ושורה (6) ל-nums.append(num) (או שינוי שורה 3 ל-if num not in nums:)' },
              { id: 'fix_b2', code: 'שינוי שורה (2) ל-num = input()' },
              { id: 'fix_b3', code: 'שינוי שורה (4) ל-nums.pop(num)' },
              { id: 'fix_b4', code: 'שינוי שורה (3) ל-if nums in num:' }
            ]
          }
        ]
      },
      grading_config: {
        subQuestions: [
          {
            id: 'q5_a',
            points: 6,
            linePoints: 2,
            fixPoints: 4,
            originalLines: [
              'lst1 = ["a", "b", "c", "a"]',
              'lst2 = lst1',
              'lst1.reverse()',
              'if lst1 == lst2:',
              '    print("Palindrome")',
              'else:',
              '    print("Not Palindrome")'
            ],
            validBuggyLines: [2, '2'],
            correctFixOptionId: 'fix_a1',
            acceptedFixes: ['lst2 = lst1.copy()', 'lst2 = lst1[:]', 'lst2 = list(lst1)'],
            correctAnswerDisplay: 'שורה שגויה: (2) | תיקון: lst2 = lst1.copy() או lst2 = lst1[:]',
            explanation: 'בשורה (2), הפקודה lst2 = lst1 אינה יוצרת העתק חדש של הרשימה אלא מצביעה לאותה רשימה בזיכרון. לכן כשהופכים את lst1 בשורה (3), גם lst2 מתהפכת והן תמיד שוות! יש ליצור עותק נפרד באמצעות lst1.copy() או lst1[:].'
          },
          {
            id: 'q5_b',
            points: 4,
            linePoints: 1.5,
            fixPoints: 2.5,
            originalLines: [
              'nums = [4, 8, 12, 16]',
              'num = int(input())',
              'if num in nums:',
              '    nums.append(num)',
              'else:',
              '    nums.remove(num)',
              'print(nums)'
            ],
            validBuggyLines: [3, 4, 6, '3', '4', '6', '4,6', '4, 6', '4 ו-6'],
            correctFixOptionId: 'fix_b1',
            acceptedFixes: ['nums.remove(num)', 'if num not in nums:'],
            correctAnswerDisplay: 'שורה שגויה: (4) ו-(6) (או תנאי שורה 3) | תיקון: להסיר כשקיים (nums.remove) ולהוסיף כשאינו קיים (nums.append)',
            explanation: 'בקוד הנתון הפעולות בשורות (4) ו-(6) הפוכות: כאשר המספר כבר נמצא ברשימה (if num in nums) הקוד מוסיף אותו שוב, וכאשר אינו נמצא הוא מנסה להסיר אותו.'
          }
        ]
      }
    },

    // חלק ד' - שאלה 6 (10 נקודות)
    {
      section_id: 'part_d',
      order_index: 6,
      question_type: 'code_completion',
      title: 'שאלה 6 – השלמת קוד: פירוק מחרוזת למקטעים (10 נקודות)',
      prompt: 'השלימו את 5 המקומות החסרים בקוד הבא (2 נקודות לכל השלמה) כך שהתוכנית תקלוט מחרוזת msg וגודל מקטע size, תפרק את msg למקטעים באורך size, ותחבר אותם עם המפריד \'#\'.\nלדוגמה: עבור msg = "abc123abc123abc" ו-size = 6 יודפס: abc123#abc123#abc',
      code_snippet: `(1)  msg = input("Enter message: ")\n(2)  size = int(input("Enter size: "))\n(3)  lst1 = []\n(4)  i = 0\n(5)  while i < len([השלמה 1]):\n(6)      txt = msg[i : i + [השלמה 2]]\n(7)      [השלמה 3].append(txt)\n(8)      i += [השלמה 4]\n(9)  delimiter = '#'\n(10) ret_txt = [השלמה 5].join(lst1)\n(11) print(ret_txt)`,
      points: 10,
      student_config: {
        numberedLines: [
          { line: 1, code: 'msg = input("Enter message: ")' },
          { line: 2, code: 'size = int(input("Enter size: "))' },
          { line: 3, code: 'lst1 = []' },
          { line: 4, code: 'i = 0' },
          { line: 5, code: 'while i < len([השלמה 1]):' },
          { line: 6, code: '    txt = msg[i : i + [השלמה 2]]' },
          { line: 7, code: '    [השלמה 3].append(txt)' },
          { line: 8, code: '    i += [השלמה 4]' },
          { line: 9, code: "delimiter = '#'" },
          { line: 10, code: 'ret_txt = [השלמה 5].join(lst1)' },
          { line: 11, code: 'print(ret_txt)' }
        ],
        blanks: [
          { id: 'b1', number: 1, label: 'השלמה 1', points: 2, options: ['msg', 'lst1', 'size', 'txt'] },
          { id: 'b2', number: 2, label: 'השלמה 2', points: 2, options: ['size', '1', 'len(msg)', 'i'] },
          { id: 'b3', number: 3, label: 'השלמה 3', points: 2, options: ['lst1', 'msg', 'ret_txt', 'size'] },
          { id: 'b4', number: 4, label: 'השלמה 4', points: 2, options: ['size', '1', 'len(txt)', '0'] },
          { id: 'b5', number: 5, label: 'השלמה 5', points: 2, options: ['delimiter', 'msg', 'txt', 'size'] }
        ]
      },
      grading_config: {
        pythonTemplate: `msg = input()\nsize = int(input())\nlst1 = []\ni = 0\nwhile i < len(__BLANK_1__):\n    txt = msg[i : i + __BLANK_2__]\n    __BLANK_3__.append(txt)\n    i += __BLANK_4__\ndelimiter = '#'\nret_txt = __BLANK_5__.join(lst1)\nprint(ret_txt)`,
        blanks: [
          { id: 'b1', number: 1, points: 2, acceptedAnswers: ['msg'], explanation: 'הלולאה רצה כל עוד האינדקס i קטן מאורך המחרוזת הנקלטת msg, כלומר len(msg).' },
          { id: 'b2', number: 2, points: 2, acceptedAnswers: ['size'], explanation: 'בכל איטרציה אנו חותכים מקטע באורך size החל מאינדקס i ועד i + size.' },
          { id: 'b3', number: 3, points: 2, acceptedAnswers: ['lst1'], explanation: 'אנו מוסיפים את המקטע txt לתוך הרשימה lst1 שהוגדרה בשורה (3), כלומר lst1.append(txt).' },
          { id: 'b4', number: 4, points: 2, acceptedAnswers: ['size'], explanation: 'כדי לעבור לתחילת המקטע הבא במחרוזת, מקדמים את האינדקס i בגודל המקטע size.' },
          { id: 'b5', number: 5, points: 2, acceptedAnswers: ['delimiter', "'#'", '"#"'], explanation: 'הפעולה delimiter.join(lst1) מחברת את כל המקטעים שברשימה lst1 למחרוזת אחת עם המפריד delimiter (\'#\').' }
        ]
      }
    }
  ];

  return {
    title: 'מבחן בפייתון – 40 דקות',
    description: 'מבחן מדורג בפייתון ב-4 רמות קושי (תנאים, מחרוזות, רשימות, לולאות, איתור באגים והשלמת קוד) עד 100 נקודות.',
    duration_minutes: 40,
    max_violations: 1,
    sections,
    questions
  };
}

function upsertExamIntoRepository(examData) {
  const existing = db
    .prepare('SELECT id FROM exams WHERE title = ? ORDER BY id ASC LIMIT 1')
    .get(examData.title);

  if (existing) {
    const updateTx = db.transaction(() => {
      db.prepare(`
        UPDATE exams
        SET description = ?, duration_minutes = ?, sections_json = ?, is_open = 1
        WHERE id = ?
      `).run(
        examData.description,
        examData.duration_minutes,
        JSON.stringify(examData.sections),
        existing.id
      );

      for (const q of examData.questions) {
        const existingQ = db
          .prepare('SELECT id FROM questions WHERE exam_id = ? AND order_index = ?')
          .get(existing.id, q.order_index);

        if (existingQ) {
          db.prepare(`
            UPDATE questions
            SET section_id = ?, question_type = ?, title = ?, prompt = ?,
                code_snippet = ?, points = ?, student_config_json = ?, grading_config_json = ?
            WHERE id = ?
          `).run(
            q.section_id,
            q.question_type,
            q.title,
            q.prompt,
            q.code_snippet || '',
            q.points,
            JSON.stringify(q.student_config),
            JSON.stringify(q.grading_config),
            existingQ.id
          );
        } else {
          db.prepare(`
            INSERT INTO questions (
              exam_id, section_id, order_index, question_type, title, prompt,
              code_snippet, points, student_config_json, grading_config_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            existing.id,
            q.section_id,
            q.order_index,
            q.question_type,
            q.title,
            q.prompt,
            q.code_snippet || '',
            q.points,
            JSON.stringify(q.student_config),
            JSON.stringify(q.grading_config)
          );
        }
      }
    });
    updateTx();
    return existing.id;
  }

  const insertTx = db.transaction(() => {
    const info = db
      .prepare(`
        INSERT INTO exams (title, description, duration_minutes, max_violations, is_open, sections_json)
        VALUES (?, ?, ?, ?, 1, ?)
      `)
      .run(
        examData.title,
        examData.description,
        examData.duration_minutes,
        examData.max_violations,
        JSON.stringify(examData.sections)
      );
    const examId = info.lastInsertRowid;

    const insertQuestion = db.prepare(`
      INSERT INTO questions (
        exam_id, section_id, order_index, question_type, title, prompt,
        code_snippet, points, student_config_json, grading_config_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const q of examData.questions) {
      insertQuestion.run(
        examId,
        q.section_id,
        q.order_index,
        q.question_type,
        q.title,
        q.prompt,
        q.code_snippet || '',
        q.points,
        JSON.stringify(q.student_config),
        JSON.stringify(q.grading_config)
      );
    }

    return examId;
  });

  return insertTx();
}

function seedDefaultExamIfNeeded() {
  initDb();
  const id1 = upsertExamIntoRepository(getDefaultExamData());
  const id2 = upsertExamIntoRepository(getGrade9ExamData());
  return {
    seeded: true,
    examIds: [id1, id2]
  };
}

if (require.main === module) {
  const result = seedDefaultExamIfNeeded();
  console.log('Seed result:', result);
}

module.exports = {
  getDefaultExamData,
  seedDefaultExamIfNeeded
};
