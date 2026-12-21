// Golf majors: the one copy of the history, used by golf.html and index.html.
// Source: the group's Golf_Friends spreadsheet, one tab per major.
//
//   date   year-month it was played; everything is ordered by this
//   paid   what each person put in: entry fee + their sub, if they made one
//   pot    the sum of paid; winner takes all, ties split it
//   potEstimated  the sheet doesn't fully record the stakes for this one
//
// Stakes in the sheet: 2017 Open $15. PGA and US Open 2020 $20 (subs $5/$10).
// Masters 2020 on: $25, Thursday sub $5 (blue in the sheet), Friday sub $15 (green).
// Estimated: 2018, 2019 and the 2020 Schwab have no stakes listed, so $20 and no
// sub fees; the other 2017 majors use $15; and 2020-21 subs aren't marked
// Thursday/Friday, so they go by whether the replacement led after round one.
// As in the sheet, Zach's own subs aren't in the pots he won in 2025. Likewise
// Jared's in the 2021 Open tie. Mark wasn't in the 2025 Open pot.
const GOLF_MAJORS = [
  {
    "slug": "masters-26",
    "name": "2026 Masters",
    "year": 2026,
    "date": "2026-04",
    "pot": 210,
    "winner": "Marc",
    "paid": {
      "Ben": 25,
      "Jared": 25,
      "Marc": 40,
      "Matt": 30,
      "Zach": 25,
      "Andrew": 25,
      "Mark": 40
    },
    "owners": {
      "Ben": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -11
          },
          {
            "name": "Patrick Reed",
            "score": -5
          },
          {
            "name": "Brooks Koepka",
            "score": -5
          },
          {
            "name": "Adam Scott",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Maverick McNealy",
          "score": -4
        },
        "score": -21
      },
      "Jared": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": 1
          },
          {
            "name": "Akshay Bhatia",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Robert MacIntyre",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Corey Conners",
            "score": 6
          }
        ],
        "alternate": {
          "name": "Justin Thomas",
          "score": 2
        },
        "score": "OUT"
      },
      "Marc": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -12
          },
          {
            "name": "Justin Rose",
            "score": -10
          },
          {
            "name": "Jordan Spieth",
            "score": -5
          },
          {
            "name": "Wyndham Clark",
            "sub": true,
            "score": -3
          }
        ],
        "alternate": {
          "name": "Sepp Straka",
          "sub": true,
          "score": 2
        },
        "score": -27
      },
      "Matt": {
        "golfers": [
          {
            "name": "Ludvig Åberg",
            "score": -3
          },
          {
            "name": "Cameron Smith",
            "sub": true,
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Collin Morikawa",
            "score": -9
          },
          {
            "name": "Sam Burns",
            "score": -9
          }
        ],
        "alternate": {
          "name": "Min Woo Lee",
          "sub": true,
          "score": "CUT",
          "cut": true
        },
        "score": -21
      },
      "Zach": {
        "golfers": [
          {
            "name": "Bryson DeChambeau",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Hideki Matsuyama",
            "score": -5
          },
          {
            "name": "Chris Gotterup",
            "score": -2
          },
          {
            "name": "Shane Lowry",
            "score": -1
          }
        ],
        "alternate": {
          "name": "Jacob Bridgeman",
          "score": 2
        },
        "score": -8
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -8
          },
          {
            "name": "Tommy Fleetwood",
            "score": 0
          },
          {
            "name": "Jake Knapp",
            "score": -7
          },
          {
            "name": "Patrick Cantlay",
            "score": -5
          }
        ],
        "alternate": {
          "name": "Viktor Hovland",
          "score": -4
        },
        "score": -20
      },
      "Mark": {
        "golfers": [
          {
            "name": "Cameron Young",
            "score": -10
          },
          {
            "name": "Matt Fitzpatrick",
            "score": -4
          },
          {
            "name": "Jason Day",
            "sub": true,
            "score": -5
          },
          {
            "name": "Russell Henley",
            "score": -10
          }
        ],
        "alternate": {
          "name": "Si Woo Kim",
          "sub": true,
          "score": 4
        },
        "score": -25
      }
    }
  },
  {
    "slug": "open-2025",
    "name": "2025 The Open Championship",
    "year": 2025,
    "date": "2025-07",
    "pot": 165,
    "winner": "Andrew",
    "paid": {
      "Marc": 25,
      "Andrew": 40,
      "Jared": 25,
      "Ben": 25,
      "Zach": 25,
      "Matt": 25,
      "Mark": 0
    },
    "owners": {
      "Marc": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -17
          },
          {
            "name": "Ludvig Åberg",
            "score": -6
          },
          {
            "name": "Jordan Spieth",
            "score": -2
          },
          {
            "name": "Hideki Matsuyama",
            "score": -7
          }
        ],
        "alternate": {
          "name": "Sahith Theegala",
          "score": "CUT",
          "cut": true
        },
        "score": -30
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -10
          },
          {
            "name": "Matt Fitzpatrick",
            "score": -11
          },
          {
            "name": "Robert MacIntyre",
            "score": -10
          },
          {
            "name": "Sam Burns",
            "sub": true,
            "score": -1
          }
        ],
        "alternate": {
          "name": "Patrick Cantlay",
          "score": "CUT",
          "cut": true
        },
        "score": -31
      },
      "Jared": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -3
          },
          {
            "name": "Viktor Hovland",
            "score": 4
          },
          {
            "name": "Adam Scott",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Ben Griffin",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Keegan Bradley",
          "score": -4
        },
        "score": "OUT"
      },
      "Ben": {
        "golfers": [
          {
            "name": "Bryson Dechambeau",
            "score": -9
          },
          {
            "name": "Collin Morikawa",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Sepp Straka",
            "score": 0
          },
          {
            "name": "Joaquín Niemann",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Brooks Koepka",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Zach": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -10
          },
          {
            "name": "Tyrrell Hatton",
            "score": -7
          },
          {
            "name": "Justin Rose",
            "score": -7
          },
          {
            "name": "Justin Thomas",
            "score": -3
          }
        ],
        "alternate": {
          "name": "Patrick Reed",
          "score": "CUT",
          "cut": true
        },
        "score": -24
      },
      "Matt": {
        "golfers": [
          {
            "name": "Tommy Fleetwood",
            "score": -7
          },
          {
            "name": "Shane Lowry",
            "score": -2
          },
          {
            "name": "Russell Henley",
            "score": -9
          },
          {
            "name": "Corey Conners",
            "score": -9
          }
        ],
        "alternate": {
          "name": "Cameron Young",
          "score": "CUT",
          "cut": true
        },
        "score": -25
      },
      "Mark": {
        "golfers": [
          {
            "name": "Cheater",
            "score": -4
          },
          {
            "name": "Liar",
            "score": 1
          },
          {
            "name": "Fraud",
            "score": -3
          },
          {
            "name": "Sandbagger",
            "sub": true,
            "score": -4
          }
        ],
        "alternate": {
          "name": "Eric",
          "score": "CUT",
          "cut": true
        },
        "score": -11
      }
    }
  },
  {
    "slug": "us-open-2025",
    "name": "2025 US Open",
    "year": 2025,
    "date": "2025-06",
    "pot": 215,
    "winner": "Ben",
    "paid": {
      "Jared": 30,
      "Marc": 25,
      "Andrew": 30,
      "Mark": 40,
      "Ben": 40,
      "Zach": 25,
      "Matt": 25
    },
    "owners": {
      "Jared": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": 4
          },
          {
            "name": "Corey Conners",
            "score": "WD",
            "cut": true
          },
          {
            "name": "Russell Henley",
            "score": 5
          },
          {
            "name": "Taylor Pendrith",
            "sub": true,
            "score": 11
          }
        ],
        "alternate": {
          "name": "Matt Fitzpatrick",
          "score": 11
        },
        "score": 20
      },
      "Marc": {
        "golfers": [
          {
            "name": "Bryson Dechambeau",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jordan Spieth",
            "score": 8
          },
          {
            "name": "Patrick Cantlay",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Cameron Young",
            "score": 3
          }
        ],
        "alternate": {
          "name": "Wyndham Clark",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": 4
          },
          {
            "name": "Nick Taylor",
            "sub": true,
            "score": 8
          },
          {
            "name": "Sam Burns",
            "score": 4
          },
          {
            "name": "Keegan Bradley",
            "score": 9
          }
        ],
        "alternate": {
          "name": "Shane Lowry",
          "score": "CUT",
          "cut": true
        },
        "score": 16
      },
      "Mark": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": 7
          },
          {
            "name": "Maverick McNealy",
            "sub": true,
            "score": 10
          },
          {
            "name": "Viktor Hovland",
            "score": 2
          },
          {
            "name": "Harris English",
            "score": 18
          }
        ],
        "alternate": {
          "name": "Sepp Straka",
          "score": "CUT",
          "cut": true
        },
        "score": 19
      },
      "Ben": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": 6
          },
          {
            "name": "Aaron Rai",
            "sub": true,
            "score": 9
          },
          {
            "name": "Tyrrell Hatton",
            "score": 3
          },
          {
            "name": "Ben Griffin",
            "score": 5
          }
        ],
        "alternate": {
          "name": "Justin Thomas",
          "score": "CUT",
          "cut": true
        },
        "score": 14
      },
      "Zach": {
        "golfers": [
          {
            "name": "Collin Morikawa",
            "score": 8
          },
          {
            "name": "Joaquín Niemann",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Hideki Matsuyama",
            "score": 12
          },
          {
            "name": "Tony Finau",
            "score": 11
          }
        ],
        "alternate": {
          "name": "Si Woo Kim",
          "score": 12
        },
        "score": 31
      },
      "Matt": {
        "golfers": [
          {
            "name": "Ludvig Åberg",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tommy Fleetwood",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Brooks Koepka",
            "score": 6
          },
          {
            "name": "Justin Rose",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Thorbjørn Olesen",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      }
    }
  },
  {
    "slug": "pga-2025",
    "name": "2025 PGA Championship",
    "year": 2025,
    "date": "2025-05",
    "pot": 175,
    "winner": "Zach",
    "paid": {
      "Zach": 25,
      "Ben": 25,
      "Mark": 25,
      "Jared": 25,
      "Marc": 25,
      "Andrew": 25,
      "Matt": 25
    },
    "owners": {
      "Zach": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -11
          },
          {
            "name": "Tyrrell Hatton",
            "score": 6
          },
          {
            "name": "Tony Finau",
            "sub": true,
            "score": -2
          },
          {
            "name": "Will Zalatoris",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Jordan Spieth",
          "score": "CUT",
          "cut": true
        },
        "score": -7
      },
      "Ben": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": 3
          },
          {
            "name": "Joaquín Niemann",
            "score": -4
          },
          {
            "name": "Patrick Cantlay",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Russell Henley",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Sungjae Im",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Mark": {
        "golfers": [
          {
            "name": "Bryson DeChambeau",
            "score": -6
          },
          {
            "name": "Justin Rose",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Min Woo Lee",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jason Day",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Rickie Fowler",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Jared": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -1
          },
          {
            "name": "Tommy Fleetwood",
            "score": 2
          },
          {
            "name": "Sepp Straka",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Brooks Koepka",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Mackenzie Hughes",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Marc": {
        "golfers": [
          {
            "name": "Ludvig Åberg",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Viktor Hovland",
            "score": -1
          },
          {
            "name": "Hideki Matsuyama",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Cameron Young",
            "score": 3
          }
        ],
        "alternate": {
          "name": "Dustin Johnson",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Shane Lowry",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Patrick Reed",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Corey Conners",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Daniel Berger",
          "score": 0
        },
        "score": "OUT"
      },
      "Matt": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -4
          },
          {
            "name": "Collin Morikawa",
            "score": 4
          },
          {
            "name": "Matt Fitzpatrick",
            "score": -4
          },
          {
            "name": "Tom Kim",
            "score": 9
          }
        ],
        "alternate": {
          "name": "Taylor Pendrith",
          "score": -5
        },
        "score": -4
      }
    }
  },
  {
    "slug": "masters-2025",
    "name": "2025 Masters",
    "year": 2025,
    "date": "2025-04",
    "pot": 175,
    "winner": "Zach",
    "paid": {
      "Marc": 25,
      "Mark": 25,
      "Ben": 25,
      "Matt": 25,
      "Andrew": 25,
      "Jared": 25,
      "Zach": 25
    },
    "owners": {
      "Marc": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -8
          },
          {
            "name": "Tommy Fleetwood",
            "score": -2
          },
          {
            "name": "Min Woo Lee",
            "score": 6
          },
          {
            "name": "Tom Kim",
            "score": 9
          }
        ],
        "alternate": {
          "name": "Sahith Theegala",
          "score": 0
        },
        "score": -4
      },
      "Mark": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -12
          },
          {
            "name": "Viktor Hovland",
            "score": -2
          },
          {
            "name": "Russell Henley",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Sepp Straka",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Billy Horschel",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Ben": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -3
          },
          {
            "name": "Joaquín Niemann",
            "score": 0
          },
          {
            "name": "Shane Lowry",
            "score": 4
          },
          {
            "name": "Patrick Reed",
            "score": -9
          }
        ],
        "alternate": {
          "name": "Sergio Garcia",
          "score": "CUT",
          "cut": true
        },
        "score": -12
      },
      "Matt": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": -3
          },
          {
            "name": "Hideki Matsuyama",
            "score": -2
          },
          {
            "name": "Robert MacIntyre",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Dustin Johnson",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Brian Harman",
          "score": 2
        },
        "score": "OUT"
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Collin Morikawa",
            "score": -3
          },
          {
            "name": "Justin Thomas",
            "score": 2
          },
          {
            "name": "Patrick Cantlay",
            "score": 2
          },
          {
            "name": "Cameron Smith",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Maverick McNealy",
          "score": 1
        },
        "score": 1
      },
      "Jared": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -5
          },
          {
            "name": "Bryson DeChambeau",
            "score": -7
          },
          {
            "name": "Will Zalatoris",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Wyndham Clark",
            "score": 5
          }
        ],
        "alternate": {
          "name": "Keegan Bradley",
          "score": "CUT",
          "cut": true
        },
        "score": -7
      },
      "Zach": {
        "golfers": [
          {
            "name": "Akshay Bhatia",
            "sub": true,
            "score": 4
          },
          {
            "name": "Ludvig Åberg",
            "score": -6
          },
          {
            "name": "Tyrrell Hatton",
            "score": -3
          },
          {
            "name": "Corey Conners",
            "score": -5
          }
        ],
        "alternate": {
          "name": "Brooks Koepka",
          "score": "CUT",
          "cut": true
        },
        "score": -14
      }
    }
  },
  {
    "slug": "british-open-2024",
    "name": "2024 The Open Championship",
    "year": 2024,
    "date": "2024-07",
    "pot": 225,
    "winner": "Andrew",
    "paid": {
      "Mark": 25,
      "Zach": 25,
      "Jared": 25,
      "Andrew": 40,
      "Ben": 40,
      "Matt": 40,
      "Marc": 30
    },
    "owners": {
      "Mark": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tommy Fleetwood",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Robert MacIntyre",
            "score": 9
          },
          {
            "name": "Davis Thompson",
            "score": 12
          }
        ],
        "alternate": {
          "name": "Dean Burmester",
          "score": 3
        },
        "score": "OUT"
      },
      "Zach": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -1
          },
          {
            "name": "Tyrrell Hatton",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tony Finau",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Wyndham Clark",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Max Homa",
          "score": 8
        },
        "score": "OUT"
      },
      "Jared": {
        "golfers": [
          {
            "name": "Collin Morikawa",
            "score": 2
          },
          {
            "name": "Patrick Cantlay",
            "score": 5
          },
          {
            "name": "Cameron Young",
            "score": 6
          },
          {
            "name": "Brian Harman",
            "score": 11
          }
        ],
        "alternate": {
          "name": "Sam Burns",
          "score": 6
        },
        "score": 13
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -9
          },
          {
            "name": "Brooks Koepka",
            "score": 8
          },
          {
            "name": "Alex Noren",
            "sub": true,
            "score": 1
          },
          {
            "name": "Sungjae Im",
            "score": -1
          }
        ],
        "alternate": {
          "name": "Sahith Theegala",
          "score": "CUT",
          "cut": true
        },
        "score": -9
      },
      "Ben": {
        "golfers": [
          {
            "name": "Ludvig Åberg",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jon Rahm",
            "score": -1
          },
          {
            "name": "Aaron Rai",
            "sub": true,
            "score": 15
          },
          {
            "name": "Corey Conners",
            "score": 5
          }
        ],
        "alternate": {
          "name": "Cameron Smith",
          "score": "CUT",
          "cut": true
        },
        "score": 19
      },
      "Matt": {
        "golfers": [
          {
            "name": "Bryson DeChambeau",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Shane Lowry",
            "score": -4
          },
          {
            "name": "Matt Fitzpatrick",
            "score": 9
          },
          {
            "name": "Sepp Straka",
            "sub": true,
            "score": 4
          }
        ],
        "alternate": {
          "name": "Min Woo Lee",
          "score": "CUT",
          "cut": true
        },
        "score": 9
      },
      "Marc": {
        "golfers": [
          {
            "name": "Viktor Hovland",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Justin Thomas",
            "sub": true,
            "score": 6
          },
          {
            "name": "Hideki Matsuyama",
            "score": 12
          },
          {
            "name": "Joaquín Niemann",
            "score": 10
          }
        ],
        "alternate": {
          "name": "Tom Kim",
          "score": "CUT",
          "cut": true
        },
        "score": 28
      }
    }
  },
  {
    "slug": "us-open-2024",
    "name": "2024 US Open",
    "year": 2024,
    "date": "2024-06",
    "pot": 210,
    "winner": "Ben",
    "paid": {
      "Marc": 25,
      "Zach": 40,
      "Jared": 25,
      "Ben": 40,
      "Andrew": 30,
      "Mark": 25,
      "Matt": 25
    },
    "owners": {
      "Marc": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": 8
          },
          {
            "name": "Patrick Cantlay",
            "score": -4
          },
          {
            "name": "Cameron Smith",
            "score": 7
          },
          {
            "name": "Wyndham Clark",
            "score": 12
          }
        ],
        "alternate": {
          "name": "Dustin Johnson",
          "score": "CUT",
          "cut": true
        },
        "score": 11
      },
      "Zach": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -1
          },
          {
            "name": "Justin Thomas",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tony Finau",
            "score": -4
          },
          {
            "name": "Cameron Young",
            "sub": true,
            "score": 14
          }
        ],
        "alternate": {
          "name": "Jason Day",
          "score": "CUT",
          "cut": true
        },
        "score": 9
      },
      "Jared": {
        "golfers": [
          {
            "name": "Collin Morikawa",
            "score": 2
          },
          {
            "name": "Sahith Theegala",
            "score": 7
          },
          {
            "name": "Russell Henley",
            "score": -1
          },
          {
            "name": "Keegan Bradley",
            "score": 7
          }
        ],
        "alternate": {
          "name": "Christiaan Bezuidenhout",
          "score": 7
        },
        "score": 8
      },
      "Ben": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -5
          },
          {
            "name": "Hideki Matsuyama",
            "score": -2
          },
          {
            "name": "Matt Fitzpatrick",
            "score": 13
          },
          {
            "name": "Min Woo Lee",
            "sub": true,
            "score": 5
          }
        ],
        "alternate": {
          "name": "Sungjae Im",
          "score": "CUT",
          "cut": true
        },
        "score": -2
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Bryson DeChambeau",
            "score": -6
          },
          {
            "name": "Corey Conners",
            "sub": true,
            "score": 0
          },
          {
            "name": "Tyrrell Hatton",
            "score": 6
          },
          {
            "name": "Sepp Straka",
            "score": 12
          }
        ],
        "alternate": {
          "name": "Viktor Hovland",
          "score": "CUT",
          "cut": true
        },
        "score": 0
      },
      "Mark": {
        "golfers": [
          {
            "name": "Ludvig Åberg",
            "score": 1
          },
          {
            "name": "Tommy Fleetwood",
            "score": 3
          },
          {
            "name": "Will Zalatoris",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Shane Lowry",
            "score": 4
          }
        ],
        "alternate": {
          "name": "Jordan Spieth",
          "score": 8
        },
        "score": 8
      },
      "Matt": {
        "golfers": [
          {
            "name": "Max Homa",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Brooks Koepka",
            "score": 6
          },
          {
            "name": "Tom Kim",
            "score": 6
          },
          {
            "name": "Sam Burns",
            "score": 0
          }
        ],
        "alternate": {
          "name": "Dean Burmester",
          "score": 15
        },
        "score": 12
      }
    }
  },
  {
    "slug": "pga-2024",
    "name": "2024 PGA Championship",
    "year": 2024,
    "date": "2024-05",
    "pot": 195,
    "winner": "Marc",
    "paid": {
      "Mark": 25,
      "Marc": 30,
      "Ben": 25,
      "Matt": 40,
      "Zach": 25,
      "Andrew": 25,
      "Jared": 25
    },
    "owners": {
      "Mark": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -12
          },
          {
            "name": "Patrick Cantlay",
            "score": -5
          },
          {
            "name": "Cameron Smith",
            "score": -3
          },
          {
            "name": "Sam Burns",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Talor Gooch",
          "score": -4
        },
        "score": -20
      },
      "Marc": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -13
          },
          {
            "name": "Viktor Hovland",
            "score": -19
          },
          {
            "name": "Hideki Matsuyama",
            "score": -8
          },
          {
            "name": "Tom Kim",
            "sub": true,
            "score": -9
          }
        ],
        "alternate": {
          "name": "Dustin Johnson",
          "score": -6
        },
        "score": -41
      },
      "Ben": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Joaquín Niemann",
            "score": -7
          },
          {
            "name": "Justin Thomas",
            "score": -13
          },
          {
            "name": "Min Woo Lee",
            "score": -9
          }
        ],
        "alternate": {
          "name": "Jordan Spieth",
          "score": -6
        },
        "score": -29
      },
      "Matt": {
        "golfers": [
          {
            "name": "Bryson Dechambeau",
            "score": -19
          },
          {
            "name": "Will Zalatoris",
            "score": -6
          },
          {
            "name": "Tyrrell Hatton",
            "score": -3
          },
          {
            "name": "Brian Harman",
            "sub": true,
            "score": -9
          }
        ],
        "alternate": {
          "name": "Sungjae Im",
          "score": "CUT",
          "cut": true
        },
        "score": -34
      },
      "Zach": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": -9
          },
          {
            "name": "Wyndham Clark",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Cameron Young",
            "score": -3
          },
          {
            "name": "Sahith Theegala",
            "score": -11
          }
        ],
        "alternate": {
          "name": "Sepp Straka",
          "score": "CUT",
          "cut": true
        },
        "score": -23
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -20
          },
          {
            "name": "Max Homa",
            "score": -8
          },
          {
            "name": "Tommy Fleetwood",
            "score": -9
          },
          {
            "name": "Jason Day",
            "score": -6
          }
        ],
        "alternate": {
          "name": "Matt Fitzpatrick",
          "score": "CUT",
          "cut": true
        },
        "score": -37
      },
      "Jared": {
        "golfers": [
          {
            "name": "Ludvig Åberg",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Collin Morikawa",
            "score": -14
          },
          {
            "name": "Byeong Hun An",
            "score": -6
          },
          {
            "name": "Si Woo Kim",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Akshay Bhatia",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      }
    }
  },
  {
    "slug": "masters-2024",
    "name": "2024 Masters",
    "year": 2024,
    "date": "2024-04",
    "pot": 205,
    "winner": "Mark",
    "paid": {
      "Mark": 40,
      "Andrew": 25,
      "Matt": 25,
      "Jared": 25,
      "Ben": 40,
      "Zach": 25,
      "Marc": 25
    },
    "owners": {
      "Mark": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -11
          },
          {
            "name": "Jason Day",
            "sub": true,
            "score": 5
          },
          {
            "name": "Viktor Hovland",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Max Homa",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Dustin Johnson",
          "score": "CUT",
          "cut": true
        },
        "score": -10
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": 4
          },
          {
            "name": "Matt Fitzpatrick",
            "score": 4
          },
          {
            "name": "Shane Lowry",
            "score": 8
          },
          {
            "name": "Cameron Young",
            "score": 0
          }
        ],
        "alternate": {
          "name": "Russell Henley",
          "score": 7
        },
        "score": 8
      },
      "Matt": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": 9
          },
          {
            "name": "Will Zalatoris",
            "score": 0
          },
          {
            "name": "Brian Harman",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tyrrell Hatton",
            "score": 0
          }
        ],
        "alternate": {
          "name": "Akshay Bhatia",
          "score": 6
        },
        "score": 9
      },
      "Jared": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": 9
          },
          {
            "name": "Ludvig Åberg",
            "score": -7
          },
          {
            "name": "Patrick Cantlay",
            "score": 4
          },
          {
            "name": "Patrick Reed",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Si Woo Kim",
          "score": 5
        },
        "score": -2
      },
      "Ben": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -1
          },
          {
            "name": "Tommy Fleetwood",
            "sub": true,
            "score": -4
          },
          {
            "name": "Justin Thomas",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Bryson DeChambeau",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Jordan Spieth",
          "score": "CUT",
          "cut": true
        },
        "score": -7
      },
      "Zach": {
        "golfers": [
          {
            "name": "Hideki Matsuyama",
            "score": 7
          },
          {
            "name": "Joaquín Niemann",
            "score": 4
          },
          {
            "name": "Tony Finau",
            "score": 13
          },
          {
            "name": "Sahith Theegala",
            "score": 9
          }
        ],
        "alternate": {
          "name": "Corey Conners",
          "score": 7
        },
        "score": 20
      },
      "Marc": {
        "golfers": [
          {
            "name": "Wyndham Clark",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Cameron Smith",
            "score": -2
          },
          {
            "name": "Tom Kim",
            "score": 5
          },
          {
            "name": "Collin Morikawa",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Sungjae Im",
          "score": "CUT",
          "cut": true
        },
        "score": -1
      }
    }
  },
  {
    "slug": "british-open-2023",
    "name": "2023 The Open Championship",
    "year": 2023,
    "date": "2023-07",
    "pot": 220,
    "winner": "Mark",
    "paid": {
      "Zach": 25,
      "Mark": 40,
      "Jared": 40,
      "Matt": 25,
      "Andrew": 25,
      "Marc": 40,
      "Ben": 25
    },
    "owners": {
      "Zach": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": 0
          },
          {
            "name": "Tyrrell Hatton",
            "score": -1
          },
          {
            "name": "Collin Morikawa",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Robert MacIntyre",
            "score": 10
          }
        ],
        "alternate": {
          "name": "Sam Burns",
          "score": "CUT",
          "cut": true
        },
        "score": 9
      },
      "Mark": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -6
          },
          {
            "name": "Max Homa",
            "score": -4
          },
          {
            "name": "Wyndham Clark",
            "score": 1
          },
          {
            "name": "Jason Day",
            "sub": true,
            "score": -7
          }
        ],
        "alternate": {
          "name": "Si Woo Kim",
          "score": "CUT",
          "cut": true
        },
        "score": -17
      },
      "Jared": {
        "golfers": [
          {
            "name": "Cameron Smith",
            "score": 1
          },
          {
            "name": "Min Woo Lee",
            "sub": true,
            "score": 2
          },
          {
            "name": "Jordan Spieth",
            "score": 0
          },
          {
            "name": "Cameron Young",
            "score": -5
          }
        ],
        "alternate": {
          "name": "Rickie Fowler",
          "score": 0
        },
        "score": -4
      },
      "Matt": {
        "golfers": [
          {
            "name": "Viktor Hovland",
            "score": -3
          },
          {
            "name": "Bryson DeChambeau",
            "score": 7
          },
          {
            "name": "Shane Lowry",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Keegan Bradley",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Phil Mickelson",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -7
          },
          {
            "name": "Patrick Cantlay",
            "score": 1
          },
          {
            "name": "Matt Fitzpatrick",
            "score": 2
          },
          {
            "name": "Tom Kim",
            "score": -7
          }
        ],
        "alternate": {
          "name": "Justin Thomas",
          "score": "CUT",
          "cut": true
        },
        "score": -13
      },
      "Marc": {
        "golfers": [
          {
            "name": "Tommy Fleetwood",
            "score": -4
          },
          {
            "name": "Louis Oosthuizen",
            "sub": true,
            "score": 0
          },
          {
            "name": "Hideki Matsuyama",
            "score": -3
          },
          {
            "name": "Adam Scott",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Dustin Johnson",
          "score": "CUT",
          "cut": true
        },
        "score": -7
      },
      "Ben": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": 8
          },
          {
            "name": "Xander Schauffele",
            "score": -2
          },
          {
            "name": "Justin Rose",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tony Finau",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Corey Conners",
          "score": 4
        },
        "score": "OUT"
      }
    }
  },
  {
    "slug": "us-open-2023",
    "name": "2023 US Open",
    "year": 2023,
    "date": "2023-06",
    "pot": 190,
    "winner": "Zach",
    "paid": {
      "Mark": 25,
      "Andrew": 25,
      "Ben": 25,
      "Matt": 25,
      "Zach": 40,
      "Marc": 25,
      "Jared": 25
    },
    "owners": {
      "Mark": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -7
          },
          {
            "name": "Jason Day",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Justin Rose",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Kurt Kitayama",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Wyndham Clark",
          "score": -10
        },
        "score": "OUT"
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -3
          },
          {
            "name": "Jordan Spieth",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tyrrell Hatton",
            "score": 2
          },
          {
            "name": "Patrick Reed",
            "score": 8
          }
        ],
        "alternate": {
          "name": "Adam Scott",
          "score": "CUT",
          "cut": true
        },
        "score": 7
      },
      "Ben": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": -1
          },
          {
            "name": "Patrick Cantlay",
            "score": -2
          },
          {
            "name": "Collin Morikawa",
            "score": -2
          },
          {
            "name": "Shane Lowry",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Si Woo Kim",
          "score": 4
        },
        "score": -5
      },
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": -3
          },
          {
            "name": "Tony Finau",
            "score": 3
          },
          {
            "name": "Bryson DeChambeau",
            "score": 1
          },
          {
            "name": "Rickie Fowler",
            "score": -5
          }
        ],
        "alternate": {
          "name": "Phil Mickelson",
          "score": "CUT",
          "cut": true
        },
        "score": -7
      },
      "Zach": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -9
          },
          {
            "name": "Xander Schauffele",
            "score": -3
          },
          {
            "name": "Gary Woodland",
            "sub": true,
            "score": 6
          },
          {
            "name": "Sahith Theegala",
            "score": 2
          }
        ],
        "alternate": {
          "name": "Tommy Fleetwood",
          "score": -5
        },
        "score": -10
      },
      "Marc": {
        "golfers": [
          {
            "name": "Viktor Hovland",
            "score": 0
          },
          {
            "name": "Max Homa",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Hideki Matsuyama",
            "score": 3
          },
          {
            "name": "Sungjae Im",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Joaquin Niemann",
          "score": 3
        },
        "score": "OUT"
      },
      "Jared": {
        "golfers": [
          {
            "name": "Cameron Smith",
            "score": -6
          },
          {
            "name": "Matt Fitzpatrick",
            "score": -1
          },
          {
            "name": "Cameron Young",
            "score": 3
          },
          {
            "name": "Justin Thomas",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Tom Kim",
          "score": -4
        },
        "score": -4
      }
    }
  },
  {
    "slug": "pga-2023",
    "name": "2023 PGA Championship",
    "year": 2023,
    "date": "2023-05",
    "pot": 165,
    "winner": "Ben",
    "paid": {
      "Zach": 40,
      "Andrew": 25,
      "Ben": 25,
      "Matt": 25,
      "Jared": 25,
      "Mark": 25
    },
    "owners": {
      "Zach": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": 7
          },
          {
            "name": "Brooks Koepka",
            "score": -9
          },
          {
            "name": "Sahith Theegala",
            "sub": true,
            "score": 6
          },
          {
            "name": "Tommy Fleetwood",
            "score": 2
          }
        ],
        "alternate": {
          "name": "Cameron Young",
          "score": "CUT",
          "cut": true
        },
        "score": -1
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -7
          },
          {
            "name": "Xander Schauffele",
            "score": 2
          },
          {
            "name": "Jason Day",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Rickie Fowler",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Gary Woodland",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Ben": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -2
          },
          {
            "name": "Patrick Cantlay",
            "score": -1
          },
          {
            "name": "Collin Morikawa",
            "score": 4
          },
          {
            "name": "Tyrrell Hatton",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Sam Burns",
          "score": "CUT",
          "cut": true
        },
        "score": -2
      },
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": 9
          },
          {
            "name": "Jordan Spieth",
            "score": 5
          },
          {
            "name": "Viktor Hovland",
            "score": -7
          },
          {
            "name": "Abraham Ancer",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Phil Mickelson",
          "score": 10
        },
        "score": 7
      },
      "Jared": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": 12
          },
          {
            "name": "Matt Fitzpatrick",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Cameron Smith",
            "score": -1
          },
          {
            "name": "Sungjae Im",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Wyndham Clark",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Mark": {
        "golfers": [
          {
            "name": "Max Homa",
            "score": 9
          },
          {
            "name": "Tony Finau",
            "score": 15
          },
          {
            "name": "Si Woo Kim",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Kurt Kitayama",
            "score": -3
          }
        ],
        "alternate": {
          "name": "Hideki Matsuyama",
          "score": 5
        },
        "score": 21
      }
    }
  },
  {
    "slug": "masters-23",
    "name": "2023 Masters",
    "year": 2023,
    "date": "2023-04",
    "pot": 150,
    "winner": "Andrew",
    "paid": {
      "Matt": 25,
      "Ben": 25,
      "Andrew": 25,
      "Mark": 25,
      "Jared": 25,
      "Zach": 25
    },
    "owners": {
      "Matt": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Shane Lowry",
            "score": -2
          },
          {
            "name": "Corey Conners",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Talor Gooch",
            "score": 4
          }
        ],
        "alternate": {
          "name": "Mito Pereira",
          "score": 6
        },
        "score": "OUT"
      },
      "Ben": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -4
          },
          {
            "name": "Patrick Cantlay",
            "score": -3
          },
          {
            "name": "Collin Morikawa",
            "score": -4
          },
          {
            "name": "Justin Rose",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Joaquin Niemann",
          "score": -2
        },
        "score": -11
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -12
          },
          {
            "name": "Tony Finau",
            "score": 0
          },
          {
            "name": "Max Homa",
            "score": 6
          },
          {
            "name": "Brooks Koepka",
            "score": -8
          }
        ],
        "alternate": {
          "name": "Tommy Fleetwood",
          "score": 3
        },
        "score": -20
      },
      "Mark": {
        "golfers": [
          {
            "name": "Cameron Smith",
            "score": 4
          },
          {
            "name": "Xander Schauffele",
            "score": -4
          },
          {
            "name": "Dustin Johnson",
            "score": 8
          },
          {
            "name": "SungJae Im",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Abraham Ancer",
          "score": 5
        },
        "score": -2
      },
      "Jared": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": -7
          },
          {
            "name": "Cameron Young",
            "score": -6
          },
          {
            "name": "Will Zalatoris",
            "score": "WD",
            "cut": true
          },
          {
            "name": "Viktor Hovland",
            "score": -6
          }
        ],
        "alternate": {
          "name": "Tiger Woods",
          "score": "WD",
          "cut": true
        },
        "score": -19
      },
      "Zach": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jason Day",
            "score": 5
          },
          {
            "name": "Hideki Matsuyama",
            "score": -2
          },
          {
            "name": "Sam Burns",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Sahith Theegala",
          "score": -5
        },
        "score": 4
      }
    }
  },
  {
    "slug": "british-22",
    "name": "2022 The Open Championship",
    "year": 2022,
    "date": "2022-07",
    "pot": 165,
    "winner": "Andrew",
    "paid": {
      "Jared": 25,
      "Zach": 25,
      "Matt": 25,
      "Ben": 25,
      "Andrew": 40,
      "Marc": 25
    },
    "owners": {
      "Jared": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -18
          },
          {
            "name": "Tommy Fleetwood",
            "score": -14
          },
          {
            "name": "Collin Morikawa",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Justin Rose",
            "score": "WD",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Gary Woodland",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Zach": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -9
          },
          {
            "name": "Patrick Cantlay",
            "score": -12
          },
          {
            "name": "Dustin Johnson",
            "score": -13
          },
          {
            "name": "Tiger Woods",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Christiaan Bezuidenhout",
          "score": -2
        },
        "score": -34
      },
      "Matt": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -7
          },
          {
            "name": "Will Zalatoris",
            "score": -8
          },
          {
            "name": "Louis Oosthuizen",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Seamus Power",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Phil Mickelson",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Ben": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": -12
          },
          {
            "name": "Matt Fitzpatrick",
            "score": -9
          },
          {
            "name": "Tony Finau",
            "score": -8
          },
          {
            "name": "Max Homa",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Ryan Fox",
          "score": "CUT",
          "cut": true
        },
        "score": -29
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -10
          },
          {
            "name": "Cameron Smith",
            "score": -20
          },
          {
            "name": "Viktor Hovland",
            "sub": true,
            "score": -14
          },
          {
            "name": "Tyrrell Hatton",
            "score": -11
          }
        ],
        "alternate": {
          "name": "Sam Burns",
          "score": -6
        },
        "score": -45
      },
      "Marc": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": -4
          },
          {
            "name": "Shane Lowry",
            "score": -9
          },
          {
            "name": "Hideki Matsuyama",
            "score": -2
          },
          {
            "name": "Joaquin Niemann",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Brooks Koepka",
          "score": "CUT",
          "cut": true
        },
        "score": -17
      }
    }
  },
  {
    "slug": "uso-22",
    "name": "2022 US Open",
    "year": 2022,
    "date": "2022-06",
    "pot": 150,
    "winner": "Ben",
    "paid": {
      "Andrew": 25,
      "Jared": 25,
      "Ben": 25,
      "Matt": 25,
      "Zach": 25,
      "Marc": 25
    },
    "owners": {
      "Andrew": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -1
          },
          {
            "name": "Will Zalatoris",
            "score": -4
          },
          {
            "name": "Shane Lowry",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Brooks Koepka",
            "score": 12
          }
        ],
        "alternate": {
          "name": "Corey Conners",
          "score": "CUT",
          "cut": true
        },
        "score": 7
      },
      "Jared": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -1
          },
          {
            "name": "Cameron Smith",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tony Finau",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Davis Riley",
            "score": 7
          }
        ],
        "alternate": {
          "name": "Tom Hoge",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Ben": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": 7
          },
          {
            "name": "Patrick Cantlay",
            "score": 2
          },
          {
            "name": "Matt Fitzpatrick",
            "score": -5
          },
          {
            "name": "Sungjae Im",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Louis Oosthuizen",
          "score": "CUT",
          "cut": true
        },
        "score": 4
      },
      "Matt": {
        "golfers": [
          {
            "name": "Collin Morikawa",
            "score": -1
          },
          {
            "name": "Dustin Johnson",
            "score": 5
          },
          {
            "name": "Daniel Berger",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Max Homa",
            "score": 9
          }
        ],
        "alternate": {
          "name": "Phil Mickelson",
          "score": "CUT",
          "cut": true
        },
        "score": 13
      },
      "Zach": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -6
          },
          {
            "name": "Sam Burns",
            "score": 0
          },
          {
            "name": "Viktor Hovland",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Cameron Young",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Billy Horschel",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Marc": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": 2
          },
          {
            "name": "Jordan Spieth",
            "score": 8
          },
          {
            "name": "Joaquin Niemann",
            "score": 9
          },
          {
            "name": "Hideki Matsuyama",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Justin Rose",
          "score": 7
        },
        "score": 8
      }
    }
  },
  {
    "slug": "pga-22",
    "name": "2022 PGA Championship",
    "year": 2022,
    "date": "2022-05",
    "pot": 195,
    "winner": "Jared",
    "paid": {
      "Zach": 25,
      "Ben": 25,
      "Marc": 25,
      "Jared": 25,
      "Andrew": 25,
      "Matt": 40,
      "Max": 30
    },
    "owners": {
      "Zach": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Will Zalatoris",
            "score": -5
          },
          {
            "name": "Brooks Koepka",
            "score": 8
          },
          {
            "name": "Cameron Young",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Sebastián Muñoz",
          "score": 8
        },
        "score": -1
      },
      "Ben": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": 6
          },
          {
            "name": "Shane Lowry",
            "score": 2
          },
          {
            "name": "Joaquin Niemann",
            "score": 2
          },
          {
            "name": "Daniel Berger",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Alex Noren",
          "score": "CUT",
          "cut": true
        },
        "score": 10
      },
      "Marc": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": -5
          },
          {
            "name": "Hideki Matsuyama",
            "score": 9
          },
          {
            "name": "Tony Finau",
            "score": 3
          },
          {
            "name": "Louis Oosthuizen",
            "score": 9
          }
        ],
        "alternate": {
          "name": "Si Woo Kim",
          "score": 9
        },
        "score": 7
      },
      "Jared": {
        "golfers": [
          {
            "name": "Rory Mcilroy",
            "score": -2
          },
          {
            "name": "Xander Schauffele",
            "score": 0
          },
          {
            "name": "Max Homa",
            "score": 0
          },
          {
            "name": "Tiger Woods",
            "score": "WD",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Cameron Champ",
          "score": "CUT",
          "cut": true
        },
        "score": -2
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": 4
          },
          {
            "name": "Patrick Cantlay",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Matt Fitzpatrick",
            "score": -3
          },
          {
            "name": "Corey Conners",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Russell Henley",
          "score": 9
        },
        "score": "OUT"
      },
      "Matt": {
        "golfers": [
          {
            "name": "Bubba Watson",
            "sub": true,
            "score": 3
          },
          {
            "name": "Collin Morikawa",
            "score": 8
          },
          {
            "name": "Sam Burns",
            "score": 1
          },
          {
            "name": "Tommy Fleetwood",
            "score": -3
          }
        ],
        "alternate": {
          "name": "Dustin Johnson",
          "score": "CUT",
          "cut": true
        },
        "score": 1
      },
      "Max": {
        "golfers": [
          {
            "name": "Viktor Hovland",
            "score": 5
          },
          {
            "name": "Cameron Smith",
            "score": 0
          },
          {
            "name": "Tyrrell Hatton",
            "score": 0
          },
          {
            "name": "Matt Kuchar",
            "sub": true,
            "score": 4
          }
        ],
        "alternate": {
          "name": "Billy Horschel",
          "score": 10
        },
        "score": 4
      }
    }
  },
  {
    "slug": "masters-22",
    "name": "2022 Masters",
    "year": 2022,
    "date": "2022-04",
    "pot": 180,
    "winner": "Marc",
    "paid": {
      "Max": 25,
      "Matt": 25,
      "Ben": 25,
      "Jared": 30,
      "Zach": 25,
      "Marc": 25,
      "Andrew": 25
    },
    "owners": {
      "Max": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": 4
          },
          {
            "name": "Jordan Spieth",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Sam Burns",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Corey Conners",
            "score": -3
          }
        ],
        "alternate": {
          "name": "Tiger Woods",
          "score": 13
        },
        "score": "OUT"
      },
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": 1
          },
          {
            "name": "Shane Lowry",
            "score": -5
          },
          {
            "name": "Hideki Matsuyama",
            "score": 2
          },
          {
            "name": "Abraham Ancer",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Francesco Molinari",
          "score": "CUT",
          "cut": true
        },
        "score": -2
      },
      "Ben": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": -1
          },
          {
            "name": "Viktor Hovland",
            "score": 4
          },
          {
            "name": "Daniel Berger",
            "score": 15
          },
          {
            "name": "Russell Henley",
            "score": 5
          }
        ],
        "alternate": {
          "name": "Billy Horschel",
          "score": 8
        },
        "score": 8
      },
      "Jared": {
        "golfers": [
          {
            "name": "Scottie Scheffler",
            "score": -10
          },
          {
            "name": "Will Zalatoris",
            "score": -3
          },
          {
            "name": "Joaquin Niemann",
            "score": 6
          },
          {
            "name": "Webb Simpson",
            "sub": true,
            "score": 6
          }
        ],
        "alternate": {
          "name": "Gary Woodland",
          "score": "CUT",
          "cut": true
        },
        "score": -7
      },
      "Zach": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Patrick Cantlay",
            "score": 7
          },
          {
            "name": "Louis Oosthuizen",
            "score": "WD",
            "cut": true
          },
          {
            "name": "Tyrrell Hatton",
            "score": 17
          }
        ],
        "alternate": {
          "name": "Cameron Young",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Marc": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -7
          },
          {
            "name": "Collin Morikawa",
            "score": -4
          },
          {
            "name": "Bryson DeChambeau",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Sungjae Im",
            "score": -1
          }
        ],
        "alternate": {
          "name": "Justin Rose",
          "score": "CUT",
          "cut": true
        },
        "score": -12
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Cameron Smith",
            "score": -5
          },
          {
            "name": "Xander Schauffele",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Matt Fitzpatrick",
            "score": 2
          },
          {
            "name": "Tony Finau",
            "score": 6
          }
        ],
        "alternate": {
          "name": "Si Woo Kim",
          "score": 7
        },
        "score": 3
      }
    }
  },
  {
    "slug": "british-open-2021",
    "name": "2021 The Open Championship",
    "year": 2021,
    "date": "2021-07",
    "pot": 150,
    "winner": "TIE:Andrew:Jared",
    "paid": {
      "Marc": 25,
      "Ben": 25,
      "Andrew": 25,
      "Jared": 25,
      "Matt": 25,
      "Zach": 25
    },
    "owners": {
      "Marc": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -11
          },
          {
            "name": "Patrick Reed",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Lee Westwood",
            "score": 2
          },
          {
            "name": "Joaquin Niemann",
            "score": 2
          }
        ],
        "alternate": {
          "name": "Sergio Garcia",
          "score": -4
        },
        "score": -7
      },
      "Ben": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -3
          },
          {
            "name": "Viktor Hovland",
            "score": -6
          },
          {
            "name": "Tyrrell Hatton",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tommy Fleetwood",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Daniel Berger",
          "score": -7
        },
        "score": -11
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": -8
          },
          {
            "name": "Collin Morikawa",
            "score": -15
          },
          {
            "name": "Patrick Cantlay",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Webb Simpson",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Bryson DeChambeau",
          "score": -2
        },
        "score": -27
      },
      "Jared": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": -13
          },
          {
            "name": "Louis Oosthuizen",
            "score": -11
          },
          {
            "name": "Matt Fitzpatrick",
            "score": -3
          },
          {
            "name": "Justin Rose",
            "sub": true,
            "score": 0
          }
        ],
        "alternate": {
          "name": "Harris English",
          "score": 0
        },
        "score": -27
      },
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": -7
          },
          {
            "name": "Shane Lowry",
            "score": -6
          },
          {
            "name": "Tony Finau",
            "score": -5
          },
          {
            "name": "Ian Poulter",
            "score": -3
          }
        ],
        "alternate": {
          "name": "Abraham Ancer",
          "score": 2
        },
        "score": -18
      },
      "Zach": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": 0
          },
          {
            "name": "Justin Thomas",
            "score": -1
          },
          {
            "name": "Paul Casey",
            "score": -5
          },
          {
            "name": "Scottie Scheffler",
            "score": -7
          }
        ],
        "alternate": {
          "name": "Branden Grace",
          "score": "CUT",
          "cut": true
        },
        "score": -13
      }
    }
  },
  {
    "slug": "us-open-2021",
    "name": "2021 US Open",
    "year": 2021,
    "date": "2021-06",
    "pot": 170,
    "potEstimated": true,
    "winner": "Jared",
    "paid": {
      "Ben": 25,
      "Zach": 25,
      "Andrew": 40,
      "Matt": 30,
      "Marc": 25,
      "Jared": 25
    },
    "owners": {
      "Ben": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -6
          },
          {
            "name": "Patrick Reed",
            "score": 2
          },
          {
            "name": "Patrick Cantlay",
            "score": 1
          },
          {
            "name": "Shane Lowry",
            "score": 13
          }
        ],
        "alternate": {
          "name": "Matt Fitzpatrick",
          "score": 9
        },
        "score": -3
      },
      "Zach": {
        "golfers": [
          {
            "name": "Bryson DeChambeau",
            "score": 3
          },
          {
            "name": "Viktor Hovland",
            "score": "WD",
            "cut": true
          },
          {
            "name": "Will Zalatoris",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jason Kokrak",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Abraham Ancer",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": 2
          },
          {
            "name": "Tony Finau",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Louis Oosthuizen",
            "score": -5
          },
          {
            "name": "Marc Leishman",
            "sub": true,
            "score": 12
          }
        ],
        "alternate": {
          "name": "Tyrrell Hatton",
          "score": "CUT",
          "cut": true
        },
        "score": 9
      },
      "Matt": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": -2
          },
          {
            "name": "Justin Thomas",
            "score": 2
          },
          {
            "name": "Paul Casey",
            "score": -1
          },
          {
            "name": "Rafa Cabrera Bello",
            "sub": true,
            "score": 8
          }
        ],
        "alternate": {
          "name": "Garrick Higgo",
          "score": "CUT",
          "cut": true
        },
        "score": -1
      },
      "Marc": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": 2
          },
          {
            "name": "Rory McIlroy",
            "score": -1
          },
          {
            "name": "Hideki Matsuyama",
            "score": 3
          },
          {
            "name": "Daniel Berger",
            "score": -1
          }
        ],
        "alternate": {
          "name": "SungJae Im",
          "score": 5
        },
        "score": 0
      },
      "Jared": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -1
          },
          {
            "name": "Collin Morikawa",
            "score": -2
          },
          {
            "name": "Scottie Scheffler",
            "score": -1
          },
          {
            "name": "Webb Simpson",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Gary Woodland",
          "score": 8
        },
        "score": -4
      }
    }
  },
  {
    "slug": "pga-2021",
    "name": "2021 PGA Championship",
    "year": 2021,
    "date": "2021-05",
    "pot": 150,
    "winner": "Matt",
    "paid": {
      "Marc": 25,
      "Jared": 25,
      "Matt": 25,
      "Ben": 25,
      "Zach": 25,
      "Andrew": 25
    },
    "owners": {
      "Marc": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": 2
          },
          {
            "name": "Collin Morikawa",
            "score": -1
          },
          {
            "name": "Hideki Matsuyama",
            "score": 1
          },
          {
            "name": "SungJae Im",
            "score": 0
          }
        ],
        "alternate": {
          "name": "Justin Rose",
          "score": -1
        },
        "score": 0
      },
      "Jared": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -1
          },
          {
            "name": "Tony Finau",
            "score": -1
          },
          {
            "name": "Cameron Smith",
            "score": 7
          },
          {
            "name": "Matt Fitzpatrick",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Joaquin Niemann",
          "score": 2
        },
        "score": -1
      },
      "Matt": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": 5
          },
          {
            "name": "Brooks Koepka",
            "score": -4
          },
          {
            "name": "Patrick Cantlay",
            "score": 1
          },
          {
            "name": "Paul Casey",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Emiliano Grillo",
          "score": 3
        },
        "score": -5
      },
      "Ben": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Daniel Berger",
            "score": 10
          },
          {
            "name": "Patrick Reed",
            "score": 0
          },
          {
            "name": "Sam Burns",
            "score": "WD",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Scottie Scheffler",
          "score": -1
        },
        "score": "OUT"
      },
      "Zach": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Dustin Johnson",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Abraham Ancer",
            "score": -1
          },
          {
            "name": "Will Zalatoris",
            "score": -1
          }
        ],
        "alternate": {
          "name": "Tyrrell Hatton",
          "score": 3
        },
        "score": "OUT"
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Bryson DeChambeau",
            "score": 3
          },
          {
            "name": "Viktor Hovland",
            "score": 2
          },
          {
            "name": "Webb Simpson",
            "score": 2
          },
          {
            "name": "Corey Conners",
            "score": 0
          }
        ],
        "alternate": {
          "name": "Marc Leishman",
          "score": "CUT",
          "cut": true
        },
        "score": 4
      }
    }
  },
  {
    "slug": "masters-2021",
    "name": "2021 Masters",
    "year": 2021,
    "date": "2021-04",
    "pot": 180,
    "potEstimated": true,
    "winner": "Marc",
    "paid": {
      "Jared": 25,
      "Ben": 25,
      "Marc": 25,
      "Max": 25,
      "Zach": 25,
      "Andrew": 25,
      "Matt": 30
    },
    "owners": {
      "Jared": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tony Finau",
            "score": -3
          },
          {
            "name": "Matt Fitzpatrick",
            "score": 2
          },
          {
            "name": "Joaquin Niemann",
            "score": 4
          }
        ],
        "alternate": {
          "name": "Max Homa",
          "score": "CUT",
          "cut": true
        },
        "score": 3
      },
      "Ben": {
        "golfers": [
          {
            "name": "Bryson DeChambeau",
            "score": 5
          },
          {
            "name": "Webb Simpson",
            "score": -2
          },
          {
            "name": "Daniel Berger",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tommy Fleetwood",
            "score": 5
          }
        ],
        "alternate": {
          "name": "Sergio Garcia",
          "score": "CUT",
          "cut": true
        },
        "score": 8
      },
      "Marc": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": -7
          },
          {
            "name": "Patrick Reed",
            "score": -4
          },
          {
            "name": "Hideki Matsuyama",
            "score": -10
          },
          {
            "name": "Jason Day",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Francesco Molinari",
          "score": 9
        },
        "score": -21
      },
      "Max": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": 0
          },
          {
            "name": "Cameron Smith",
            "score": -3
          },
          {
            "name": "Viktor Hovland",
            "score": 0
          },
          {
            "name": "Tyrrell Hatton",
            "score": -1
          }
        ],
        "alternate": {
          "name": "Adam Scott",
          "score": 11
        },
        "score": -4
      },
      "Zach": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -6
          },
          {
            "name": "Collin Morikawa",
            "score": -1
          },
          {
            "name": "Will Zalatoris",
            "score": -9
          },
          {
            "name": "Scottie Scheffler",
            "score": -1
          }
        ],
        "alternate": {
          "name": "Paul Casey",
          "score": 1
        },
        "score": -16
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Patrick Cantlay",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Xander Schauffele",
            "score": -7
          },
          {
            "name": "Sungjae Im",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Corey Conners",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Louis Oosthuizen",
          "score": 1
        },
        "score": "OUT"
      },
      "Matt": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Rory McIlroy",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Shane Lowry",
            "sub": true,
            "score": 0
          },
          {
            "name": "Abraham Ancer",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Lee Westwood",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      }
    }
  },
  {
    "slug": "masters-2020",
    "name": "2020 Masters",
    "year": 2020,
    "date": "2020-11",
    "pot": 175,
    "winner": "Jared",
    "paid": {
      "Jared": 25,
      "Marc": 25,
      "Matt": 25,
      "Max": 25,
      "Zach": 25,
      "Andrew": 25,
      "Ben": 25
    },
    "owners": {
      "Jared": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": -14
          },
          {
            "name": "Patrick Reed",
            "score": -9
          },
          {
            "name": "Matthew Wolff",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Cameron Champ",
            "score": -6
          }
        ],
        "alternate": {
          "name": "Brendon Todd",
          "score": "CUT",
          "cut": true
        },
        "score": -29
      },
      "Marc": {
        "golfers": [
          {
            "name": "Bryson DeChambeau",
            "score": -1
          },
          {
            "name": "Jordan Spieth",
            "score": -1
          },
          {
            "name": "Collin Morikawa",
            "score": -1
          },
          {
            "name": "Matthew Fitzpatrick",
            "score": -1
          }
        ],
        "alternate": {
          "name": "Gary Woodland",
          "score": "CUT",
          "cut": true
        },
        "score": -3
      },
      "Matt": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": -8
          },
          {
            "name": "Hideki Matsuyama",
            "score": -8
          },
          {
            "name": "Tiger Woods",
            "score": -5
          },
          {
            "name": "Shane Lowry",
            "score": -5
          }
        ],
        "alternate": {
          "name": "Rafael Cabrera Bello",
          "score": 1
        },
        "score": -21
      },
      "Max": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -8
          },
          {
            "name": "Bernd Wiesberger",
            "score": 4
          },
          {
            "name": "Jason Day",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tommy Fleetwood",
            "score": -7
          }
        ],
        "alternate": {
          "name": "Tyrrell Hatton",
          "score": "CUT",
          "cut": true
        },
        "score": -11
      },
      "Zach": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": -12
          },
          {
            "name": "Tony Finau",
            "score": -2
          },
          {
            "name": "Bubba Watson",
            "score": -1
          },
          {
            "name": "Justin Rose",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Francesco Molinari",
          "score": "CUT",
          "cut": true
        },
        "score": -18
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -8
          },
          {
            "name": "Webb Simpson",
            "score": -5
          },
          {
            "name": "Adam Scott",
            "score": -3
          },
          {
            "name": "Louis Oosthuizen",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Jason Kokrak",
          "score": "CUT",
          "cut": true
        },
        "score": -16
      },
      "Ben": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -5
          },
          {
            "name": "Patrick Cantlay",
            "score": -7
          },
          {
            "name": "Rickie Fowler",
            "score": -1
          },
          {
            "name": "Scottie Scheffler",
            "score": -5
          }
        ],
        "alternate": {
          "name": "Lee Westwood",
          "score": -3
        },
        "score": -17
      }
    }
  },
  {
    "slug": "us-open-2020",
    "name": "2020 US Open",
    "year": 2020,
    "date": "2020-09",
    "pot": 145,
    "potEstimated": true,
    "winner": "Zach",
    "paid": {
      "Marc": 20,
      "Matt": 25,
      "Ben": 25,
      "Andrew": 25,
      "Jared": 25,
      "Zach": 25
    },
    "owners": {
      "Marc": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": 5
          },
          {
            "name": "Bryson DeChambeau",
            "score": -6
          },
          {
            "name": "Jason Day",
            "score": 14
          },
          {
            "name": "Marc Leishman",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Tiger Woods",
          "score": "CUT",
          "cut": true
        },
        "score": 13
      },
      "Matt": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": 6
          },
          {
            "name": "Hideki Matsuyama",
            "score": 8
          },
          {
            "name": "Adam Scott",
            "score": 14
          },
          {
            "name": "Rafa Cabrera Bello",
            "sub": true,
            "score": 10
          }
        ],
        "alternate": {
          "name": "Phil Mickelson",
          "score": "CUT",
          "cut": true
        },
        "score": 24
      },
      "Ben": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": 10
          },
          {
            "name": "Daniel Berger",
            "score": 13
          },
          {
            "name": "Patrick Reed",
            "score": 7
          },
          {
            "name": "Joaquin Niemann",
            "sub": true,
            "score": 10
          }
        ],
        "alternate": {
          "name": "Matthew Fitzpatrick",
          "score": "CUT",
          "cut": true
        },
        "score": 27
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": 6
          },
          {
            "name": "Patrick Cantlay",
            "score": 15
          },
          {
            "name": "Brendon Todd",
            "sub": true,
            "score": 10
          },
          {
            "name": "Paul Casey",
            "score": 8
          }
        ],
        "alternate": {
          "name": "Tyrrell Hatton",
          "score": "CUT",
          "cut": true
        },
        "score": 24
      },
      "Jared": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": 5
          },
          {
            "name": "Tony Finau",
            "score": 6
          },
          {
            "name": "Viktor Hovland",
            "sub": true,
            "score": 7
          },
          {
            "name": "Sungjae Im",
            "score": 9
          }
        ],
        "alternate": {
          "name": "Justin Rose",
          "score": "CUT",
          "cut": true
        },
        "score": 18
      },
      "Zach": {
        "golfers": [
          {
            "name": "Collin Morikawa",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Webb Simpson",
            "score": 6
          },
          {
            "name": "Harris English",
            "sub": true,
            "score": 3
          },
          {
            "name": "Matthew Wolff",
            "score": 0
          }
        ],
        "alternate": {
          "name": "Tommy Fleetwood",
          "score": "CUT",
          "cut": true
        },
        "score": 9
      }
    }
  },
  {
    "slug": "pga-2020",
    "name": "2020 PGA Championship",
    "year": 2020,
    "date": "2020-08",
    "pot": 145,
    "potEstimated": true,
    "winner": "Marc",
    "paid": {
      "Jared": 20,
      "Ben": 20,
      "Marc": 20,
      "Andrew": 25,
      "Zach": 20,
      "Max": 20,
      "Matt": 20
    },
    "owners": {
      "Jared": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": -1
          },
          {
            "name": "Tony Finau",
            "score": -10
          },
          {
            "name": "Tommy Fleetwood",
            "score": -3
          },
          {
            "name": "Shane Lowry",
            "score": 3
          }
        ],
        "alternate": {
          "name": "Henrik Stenson",
          "score": 2
        },
        "score": -14
      },
      "Ben": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": -3
          },
          {
            "name": "Daniel Berger",
            "score": -7
          },
          {
            "name": "Matt Fitzpatrick",
            "score": 4
          },
          {
            "name": "Chez Reavie",
            "score": 6
          }
        ],
        "alternate": {
          "name": "Tom Lewis",
          "score": 3
        },
        "score": -6
      },
      "Marc": {
        "golfers": [
          {
            "name": "Bryson DeChambeau",
            "score": -10
          },
          {
            "name": "Rickie Fowler",
            "score": 2
          },
          {
            "name": "Jason Day",
            "score": -10
          },
          {
            "name": "Justin Rose",
            "score": -9
          }
        ],
        "alternate": {
          "name": "Marc Leishman",
          "score": 2
        },
        "score": -29
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Patrick Cantlay",
            "score": 0
          },
          {
            "name": "Webb Simpson",
            "score": -1
          },
          {
            "name": "Brendon Todd",
            "sub": true,
            "score": -6
          },
          {
            "name": "Adam Scott",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Tyrrell Hatton",
          "sub": true,
          "score": 3
        },
        "score": -11
      },
      "Zach": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -7
          },
          {
            "name": "Collin Morikawa",
            "score": -13
          },
          {
            "name": "Tiger Woods",
            "score": -1
          },
          {
            "name": "Patrick Reed",
            "score": -7
          }
        ],
        "alternate": {
          "name": "Scottie Scheffler",
          "score": -10
        },
        "score": -27
      },
      "Max": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -2
          },
          {
            "name": "Xander Schauffele",
            "score": -8
          },
          {
            "name": "Gary Woodland",
            "score": 2
          },
          {
            "name": "Jordan Spieth",
            "score": 4
          }
        ],
        "alternate": {
          "name": "Rafa Cabrera Bello",
          "score": 8
        },
        "score": -8
      },
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": -11
          },
          {
            "name": "Hideki Matsuyama",
            "score": -4
          },
          {
            "name": "Viktor Hovland",
            "score": -2
          },
          {
            "name": "Abraham Ancer",
            "score": 0
          }
        ],
        "alternate": {
          "name": "Matthew Wolff",
          "score": -10
        },
        "score": -17
      }
    }
  },
  {
    "slug": "charles-schwab-2020",
    "name": "2020 Charles Schwab Challenge",
    "year": 2020,
    "date": "2020-06",
    "pot": 120,
    "potEstimated": true,
    "winner": "Jared",
    "paid": {
      "Zach": 20,
      "Ben": 20,
      "Matt": 20,
      "Jared": 20,
      "Marc": 20,
      "Andrew": 20
    },
    "owners": {
      "Zach": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Sungjae Im",
            "score": -11
          },
          {
            "name": "Justin Rose",
            "score": -14
          },
          {
            "name": "Kevin Kisner",
            "score": -7
          }
        ],
        "alternate": {
          "name": "Ryan Palmer",
          "score": "CUT",
          "cut": true
        },
        "score": -32
      },
      "Ben": {
        "golfers": [
          {
            "name": "Webb Simpson",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jordan Spieth",
            "score": -11
          },
          {
            "name": "Collin Morikawa",
            "score": -15
          },
          {
            "name": "Scottie Scheffler",
            "score": -1
          }
        ],
        "alternate": {
          "name": "Harris English",
          "score": "CUT",
          "cut": true
        },
        "score": -27
      },
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Brooks Koepka",
            "score": -6
          },
          {
            "name": "Sergio Garcia",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Rafa Cabrera Bello",
            "score": -8
          }
        ],
        "alternate": {
          "name": "Alex Noren",
          "score": 1
        },
        "score": "OUT"
      },
      "Jared": {
        "golfers": [
          {
            "name": "Bryson Dechambeau",
            "score": -14
          },
          {
            "name": "Xander Schauffele",
            "score": -14
          },
          {
            "name": "Patrick Reed",
            "score": -13
          },
          {
            "name": "Kevin Na",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Tyrell Hatton",
          "score": "CUT",
          "cut": true
        },
        "score": -41
      },
      "Marc": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": -11
          },
          {
            "name": "Ian Poulter",
            "score": -7
          },
          {
            "name": "Gary Woodland",
            "score": -12
          },
          {
            "name": "Bubba Watson",
            "score": -13
          }
        ],
        "alternate": {
          "name": "Rickie Fowler",
          "score": "CUT",
          "cut": true
        },
        "score": -36
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Rory Mcilroy",
            "score": -6
          },
          {
            "name": "Tony Finau",
            "score": -8
          },
          {
            "name": "Marc Leishman",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Matt Kuchar",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Jason Day",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      }
    }
  },
  {
    "slug": "british-2019",
    "name": "2019 The Open Championship",
    "year": 2019,
    "date": "2019-07",
    "pot": 140,
    "potEstimated": true,
    "winner": "Max",
    "paid": {
      "Ben": 20,
      "Zach": 20,
      "Matt": 20,
      "Jared": 20,
      "Marc": 20,
      "Andrew": 20,
      "Max": 20
    },
    "owners": {
      "Ben": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": -9
          },
          {
            "name": "Matt Kuchar",
            "score": -6
          },
          {
            "name": "Matthew Fitzpatrick",
            "score": -3
          },
          {
            "name": "Eddie Pepperell",
            "score": 5
          }
        ],
        "alternate": {
          "name": "Hidecki Matsuyama",
          "score": "CUT",
          "cut": true
        },
        "score": -18
      },
      "Zach": {
        "golfers": [
          {
            "name": "Erik Van Rooyen",
            "score": -3
          },
          {
            "name": "Tommy Fleetwood",
            "score": -12
          },
          {
            "name": "Rickie Fowler",
            "score": -8
          },
          {
            "name": "Paul Casey",
            "score": 2
          }
        ],
        "alternate": {
          "name": "Rory McIlroy",
          "score": "CUT",
          "cut": true
        },
        "score": -23
      },
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": -2
          },
          {
            "name": "Henrik Stenson",
            "score": -6
          },
          {
            "name": "Jordan Spieth",
            "score": -7
          },
          {
            "name": "Bernd Wiesberger",
            "score": 2
          }
        ],
        "alternate": {
          "name": "Graeme McDowell",
          "score": -2
        },
        "score": -15
      },
      "Jared": {
        "golfers": [
          {
            "name": "Xander Schauffele",
            "score": -5
          },
          {
            "name": "Tiger Woods",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jason Day",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Rafa Cabrera Bello",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Kevin Kisner",
          "score": -2
        },
        "score": "OUT"
      },
      "Marc": {
        "golfers": [
          {
            "name": "Justin Rose",
            "score": -9
          },
          {
            "name": "Francesco Molinari",
            "score": 2
          },
          {
            "name": "Louis Oosthuizen",
            "score": 1
          },
          {
            "name": "Patrick Reed",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Phil Mickelson",
          "score": "CUT",
          "cut": true
        },
        "score": -12
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Adam Scott",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Patrick Cantlay",
            "score": -1
          },
          {
            "name": "Gary Woodland",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Bryson DeChambeau",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Tony Finau",
          "score": -7
        },
        "score": "OUT"
      },
      "Max": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -7
          },
          {
            "name": "Justin Thomas",
            "score": -4
          },
          {
            "name": "Shane Lowry",
            "score": -16
          },
          {
            "name": "Matt Wallace",
            "score": 2
          }
        ],
        "alternate": {
          "name": "Marc Leishman",
          "score": "CUT",
          "cut": true
        },
        "score": -27
      }
    }
  },
  {
    "slug": "us-open-2019",
    "name": "2019 US Open",
    "year": 2019,
    "date": "2019-06",
    "pot": 120,
    "potEstimated": true,
    "winner": "Ben",
    "paid": {
      "Matt": 20,
      "Zach": 20,
      "Ben": 20,
      "Marc": 20,
      "Max": 20,
      "Andrew": 20
    },
    "owners": {
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": 1
          },
          {
            "name": "Francesco Molinari",
            "score": -3
          },
          {
            "name": "Hideki Matsuyama",
            "score": -2
          },
          {
            "name": "Bryson DeChambeau",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Rafa Cabrera Bello",
          "score": 6
        },
        "score": -4
      },
      "Zach": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": -10
          },
          {
            "name": "Justin Thomas",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tommy Fleetwood",
            "score": 6
          },
          {
            "name": "Tony Finau",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Paul Casey",
          "score": -2
        },
        "score": "OUT"
      },
      "Ben": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -5
          },
          {
            "name": "Xander Schauffele",
            "score": -7
          },
          {
            "name": "Jason Day",
            "score": -2
          },
          {
            "name": "Henrik Stenson",
            "score": -5
          }
        ],
        "alternate": {
          "name": "Tyrrell Hatton",
          "score": -2
        },
        "score": -17
      },
      "Marc": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": 6
          },
          {
            "name": "Rickie Fowler",
            "score": 2
          },
          {
            "name": "Jon Rahm",
            "score": -7
          },
          {
            "name": "Scott Piercy",
            "score": 4
          }
        ],
        "alternate": {
          "name": "Marc Leishman",
          "score": 1
        },
        "score": -1
      },
      "Max": {
        "golfers": [
          {
            "name": "Tiger Woods",
            "score": -2
          },
          {
            "name": "Justin Rose",
            "score": -7
          },
          {
            "name": "Matt Kuchar",
            "score": -3
          },
          {
            "name": "Shane Lowry",
            "score": -1
          }
        ],
        "alternate": {
          "name": "Brandt Snedeker",
          "score": 11
        },
        "score": -12
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Graeme McDowell",
            "score": -3
          },
          {
            "name": "Adam Scott",
            "score": -6
          },
          {
            "name": "Phil Mickelson",
            "score": 4
          },
          {
            "name": "Webb Simpson",
            "score": -3
          }
        ],
        "alternate": {
          "name": "Patrick Cantlay",
          "score": -2
        },
        "score": -12
      }
    }
  },
  {
    "slug": "pga-2019",
    "name": "2019 PGA Championship",
    "year": 2019,
    "date": "2019-05",
    "pot": 120,
    "potEstimated": true,
    "winner": "Zach",
    "paid": {
      "Matt": 20,
      "Max": 20,
      "Andrew": 20,
      "Zach": 20,
      "Ben": 20,
      "Marc": 20
    },
    "owners": {
      "Matt": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jason Day",
            "score": 4
          },
          {
            "name": "Sergio Garcia",
            "sub": true,
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Phil Mickelson",
            "score": 12
          }
        ],
        "alternate": {
          "name": "Rafa Cabrera Bello",
          "score": 12
        },
        "score": "OUT"
      },
      "Max": {
        "golfers": [
          {
            "name": "Brooks Koepka",
            "score": -8
          },
          {
            "name": "Hideki Matsuyama",
            "score": 3
          },
          {
            "name": "Bryson DeChambeau",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Patrick Reed",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Kevin Kisner",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": 1
          },
          {
            "name": "Tony Finau",
            "score": 11
          },
          {
            "name": "Patrick Cantlay",
            "score": -2
          },
          {
            "name": "Ian Poulter",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Henrik Stenson",
          "score": 8
        },
        "score": 10
      },
      "Zach": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": -6
          },
          {
            "name": "Tommy Fleetwood",
            "score": 8
          },
          {
            "name": "Xander Schauffele",
            "score": 3
          },
          {
            "name": "Paul Casey",
            "score": 5
          }
        ],
        "alternate": {
          "name": "Gary Woodland",
          "score": 1
        },
        "score": 2
      },
      "Ben": {
        "golfers": [
          {
            "name": "Tiger Woods",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Justin Rose",
            "score": 5
          },
          {
            "name": "Matt Kuchar",
            "score": 1
          },
          {
            "name": "Jordan Spieth",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Bubba Watson",
          "score": "CUT",
          "cut": true
        },
        "score": 4
      },
      "Marc": {
        "golfers": [
          {
            "name": "Rickie Fowler",
            "score": 6
          },
          {
            "name": "Francesco Molinari",
            "score": 8
          },
          {
            "name": "Louis Oosthuizen",
            "score": 10
          },
          {
            "name": "Adam Scott",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Marc Leishman",
          "score": "CUT",
          "cut": true
        },
        "score": 15
      }
    }
  },
  {
    "slug": "masters-2019",
    "name": "2019 Masters",
    "year": 2019,
    "date": "2019-04",
    "pot": 120,
    "potEstimated": true,
    "winner": "Andrew",
    "paid": {
      "Zach": 20,
      "Ben": 20,
      "Matt": 20,
      "Max": 20,
      "Andrew": 20,
      "Marc": 20
    },
    "owners": {
      "Zach": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": -10
          },
          {
            "name": "Justin Thomas",
            "score": -8
          },
          {
            "name": "Adam Scott",
            "score": -6
          },
          {
            "name": "Matt Kuchar",
            "score": -8
          }
        ],
        "alternate": {
          "name": "Gary Woodland",
          "score": -3
        },
        "score": -26
      },
      "Ben": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -5
          },
          {
            "name": "Bryson DeChambeau",
            "score": -4
          },
          {
            "name": "Paul Casey",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Marc Leishman",
            "score": 1
          }
        ],
        "alternate": {
          "name": "Kevin Kisner",
          "score": -5
        },
        "score": -8
      },
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": -12
          },
          {
            "name": "Francesco Molinari",
            "score": -11
          },
          {
            "name": "Jason Day",
            "score": -11
          },
          {
            "name": "Patrick Cantlay",
            "score": -10
          }
        ],
        "alternate": {
          "name": "Rafa Cabrera Bello",
          "score": -2
        },
        "score": -34
      },
      "Max": {
        "golfers": [
          {
            "name": "Justin Rose",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Brooks Koepka",
            "score": -12
          },
          {
            "name": "Hideki Matsuyama",
            "score": -3
          },
          {
            "name": "Phil Mickelson",
            "score": -6
          }
        ],
        "alternate": {
          "name": "Sergio Garcia",
          "score": "CUT",
          "cut": true
        },
        "score": -21
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Rickie Fowler",
            "score": -10
          },
          {
            "name": "Tiger Woods",
            "score": -13
          },
          {
            "name": "Bubba Watson",
            "score": -8
          },
          {
            "name": "Xander Schauffele",
            "score": -12
          }
        ],
        "alternate": {
          "name": "Henrik Stenson",
          "score": -2
        },
        "score": -35
      },
      "Marc": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": -5
          },
          {
            "name": "Tommy Fleetwood",
            "score": -2
          },
          {
            "name": "Tony Finau",
            "score": -11
          },
          {
            "name": "Louis Oosthuizen",
            "score": -4
          }
        ],
        "alternate": {
          "name": "Patrick Reed",
          "score": -2
        },
        "score": -20
      }
    }
  },
  {
    "slug": "pga-18",
    "name": "2018 PGA Championship",
    "year": 2018,
    "date": "2018-08",
    "pot": 100,
    "potEstimated": true,
    "winner": "Zach",
    "paid": {
      "Zach": 20,
      "Andrew": 20,
      "Ben": 20,
      "Matt": 20,
      "Marc": 20
    },
    "owners": {
      "Zach": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": -10
          },
          {
            "name": "Jason Day",
            "score": -7
          },
          {
            "name": "Tiger Woods",
            "score": -14
          },
          {
            "name": "Patrick Cantlay",
            "score": -6
          }
        ],
        "alternate": {
          "name": "Paul Casey",
          "score": "CUT",
          "cut": true
        },
        "score": -31
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": -6
          },
          {
            "name": "Tommy Fleetwood",
            "score": -4
          },
          {
            "name": "Tony Finau",
            "score": -3
          },
          {
            "name": "Webb Simpson",
            "score": -7
          }
        ],
        "alternate": {
          "name": "Louis Oosthuizen",
          "score": "CUT",
          "cut": true
        },
        "score": -17
      },
      "Ben": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -2
          },
          {
            "name": "Brooks Koepka",
            "score": -16
          },
          {
            "name": "Patrick Reed",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Henrik Stenson",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Marc Leishman",
          "score": 2
        },
        "score": "OUT"
      },
      "Matt": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": -8
          },
          {
            "name": "Jon Rahm",
            "score": -11
          },
          {
            "name": "Xander Schauffele",
            "score": -4
          },
          {
            "name": "Alexander Noren",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Rafael Cabrera Bello",
          "score": -9
        },
        "score": -23
      },
      "Marc": {
        "golfers": [
          {
            "name": "Rickie Fowler",
            "score": -9
          },
          {
            "name": "Justin Rose",
            "score": -7
          },
          {
            "name": "Francesco Molinari",
            "score": -10
          },
          {
            "name": "Sergio Garcia",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": {
          "name": "Bubba Watson",
          "score": "CUT",
          "cut": true
        },
        "score": -26
      }
    }
  },
  {
    "slug": "british-open-18",
    "name": "2018 The Open Championship",
    "year": 2018,
    "date": "2018-07",
    "pot": 100,
    "potEstimated": true,
    "winner": "Ben",
    "paid": {
      "Matt": 20,
      "Zach": 20,
      "Ben": 20,
      "Marc": 20,
      "Andrew": 20
    },
    "owners": {
      "Matt": {
        "golfers": [
          {
            "name": "Justin Rose",
            "score": -6
          },
          {
            "name": "Henrik Stenson",
            "score": 1
          },
          {
            "name": "Phil Mickelson",
            "score": -1
          },
          {
            "name": "Zach Johnson",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Rafael Cabrera Bello",
          "score": 8
        },
        "score": -9
      },
      "Zach": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Justin Thomas",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Tiger Woods",
            "score": -5
          },
          {
            "name": "Marc Leishman",
            "score": 5
          }
        ],
        "alternate": {
          "name": "Russell Knox",
          "score": "CUT",
          "cut": true
        },
        "score": "OUT"
      },
      "Ben": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": -6
          },
          {
            "name": "Jon Rahm",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Alexander Noren",
            "score": -2
          },
          {
            "name": "Francesco Molinari",
            "score": -8
          }
        ],
        "alternate": {
          "name": "Branden Grace",
          "score": "CUT",
          "cut": true
        },
        "score": -16
      },
      "Marc": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": -4
          },
          {
            "name": "Tommy Fleetwood",
            "score": -3
          },
          {
            "name": "Sergio Garcia",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jason Day",
            "score": -2
          }
        ],
        "alternate": {
          "name": "Hideki Matsuyama",
          "score": "CUT",
          "cut": true
        },
        "score": -9
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Rickie Fowler",
            "score": 0
          },
          {
            "name": "Brooks Koepka",
            "score": 2
          },
          {
            "name": "Patrick Reed",
            "score": 0
          },
          {
            "name": "Paul Casey",
            "score": 4
          }
        ],
        "alternate": {
          "name": "Tyrrell Hatton",
          "score": 4
        },
        "score": 2
      }
    }
  },
  {
    "slug": "us-open-18",
    "name": "2018 US Open",
    "year": 2018,
    "date": "2018-06",
    "pot": 100,
    "potEstimated": true,
    "winner": "Andrew",
    "paid": {
      "Marc": 20,
      "Ben": 20,
      "Zach": 20,
      "Matt": 20,
      "Andrew": 20
    },
    "owners": {
      "Marc": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Rahm",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Koepka",
            "score": 1
          },
          {
            "name": "S Garcia",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": null,
        "score": "OUT"
      },
      "Ben": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": 3
          },
          {
            "name": "Woods",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Mickelson",
            "score": 16
          },
          {
            "name": "Grace",
            "score": 12
          }
        ],
        "alternate": null,
        "score": 31
      },
      "Zach": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Day",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Fleetwood",
            "score": 2
          },
          {
            "name": "Kuchar",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": null,
        "score": "OUT"
      },
      "Matt": {
        "golfers": [
          {
            "name": "Justin Thomas",
            "score": 12
          },
          {
            "name": "Hideki Matsuyama",
            "score": 10
          },
          {
            "name": "Douchmbeau",
            "score": 12
          },
          {
            "name": "Rafa",
            "score": 13
          }
        ],
        "alternate": null,
        "score": 34
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Ricki Fowler",
            "score": 11
          },
          {
            "name": "Justin Rose",
            "score": 7
          },
          {
            "name": "Patrick Reed",
            "score": 4
          },
          {
            "name": "Henrik Stenson",
            "score": 6
          }
        ],
        "alternate": null,
        "score": 17
      }
    }
  },
  {
    "slug": "masters-18",
    "name": "2018 Masters",
    "year": 2018,
    "date": "2018-04",
    "pot": 100,
    "potEstimated": true,
    "winner": "TIE:Andrew:Marc",
    "paid": {
      "Marc": 20,
      "Matt": 20,
      "Ben": 20,
      "Zach": 20,
      "Andrew": 20
    },
    "owners": {
      "Marc": {
        "golfers": [
          {
            "name": "R. Fowler",
            "score": -14
          },
          {
            "name": "J. Day",
            "score": -2
          },
          {
            "name": "S Garcia",
            "score": 15
          },
          {
            "name": "Stenson",
            "score": -9
          }
        ],
        "alternate": null,
        "score": -25
      },
      "Matt": {
        "golfers": [
          {
            "name": "D. Johnson",
            "score": -7
          },
          {
            "name": "R. Cabrera Bello",
            "score": 3
          },
          {
            "name": "H. Matsuyama",
            "score": -3
          },
          {
            "name": "K. Kisner",
            "score": 0
          }
        ],
        "alternate": null,
        "score": -10
      },
      "Ben": {
        "golfers": [
          {
            "name": "J. Spieth",
            "score": -13
          },
          {
            "name": "P. Mickelson",
            "score": 2
          },
          {
            "name": "B. Watson",
            "score": -9
          },
          {
            "name": "A. Noren",
            "score": 9
          }
        ],
        "alternate": null,
        "score": -20
      },
      "Zach": {
        "golfers": [
          {
            "name": "T. Woods",
            "score": 1
          },
          {
            "name": "J. Rose",
            "score": -6
          },
          {
            "name": "M. Kuchar",
            "score": 0
          },
          {
            "name": "L. Oostheizen",
            "score": -6
          }
        ],
        "alternate": null,
        "score": -12
      },
      "Andrew": {
        "golfers": [
          {
            "name": "J. Thomas",
            "score": -4
          },
          {
            "name": "R. McIlroy",
            "score": -9
          },
          {
            "name": "J. Rahm",
            "score": -11
          },
          {
            "name": "P. Casey",
            "score": -5
          }
        ],
        "alternate": null,
        "score": -25
      }
    }
  },
  {
    "slug": "pga-championship-17",
    "name": "2017 PGA Championship",
    "year": 2017,
    "date": "2017-08",
    "pot": 75,
    "potEstimated": true,
    "winner": "Ben",
    "paid": {
      "Max": 15,
      "Marc": 15,
      "Ben": 15,
      "Andrew": 15,
      "Matt": 15
    },
    "owners": {
      "Max": {
        "golfers": [
          {
            "name": "R. McIlroy",
            "score": 1
          },
          {
            "name": "B. Koepka",
            "score": 0
          },
          {
            "name": "S. Garcia",
            "score": 8
          },
          {
            "name": "P. Casey",
            "score": 0
          }
        ],
        "alternate": null,
        "score": 1
      },
      "Marc": {
        "golfers": [
          {
            "name": "J. Spieth",
            "score": 2
          },
          {
            "name": "A. scott",
            "score": 8
          },
          {
            "name": "H. Stenson",
            "score": 0
          },
          {
            "name": "D. Berger",
            "score": 7
          }
        ],
        "alternate": null,
        "score": 9
      },
      "Ben": {
        "golfers": [
          {
            "name": "D. Johnson",
            "score": 0
          },
          {
            "name": "J. Day",
            "score": -1
          },
          {
            "name": "J. Thomas",
            "score": -9
          },
          {
            "name": "C. Hoffman",
            "score": 5
          }
        ],
        "alternate": null,
        "score": -10
      },
      "Andrew": {
        "golfers": [
          {
            "name": "R. Fowler",
            "score": -5
          },
          {
            "name": "H. Matsuyama",
            "score": -6
          },
          {
            "name": "J. Rahm",
            "score": 7
          },
          {
            "name": "T. Pieters",
            "score": 14
          }
        ],
        "alternate": null,
        "score": -4
      },
      "Matt": {
        "golfers": [
          {
            "name": "J. Rose",
            "score": 6
          },
          {
            "name": "R. Cabrera Bello",
            "score": 7
          },
          {
            "name": "M. Kuchar",
            "score": -1
          },
          {
            "name": "P. Mickelson",
            "score": 11
          }
        ],
        "alternate": null,
        "score": 12
      }
    }
  },
  {
    "slug": "17-british-open",
    "name": "2017 The Open Championship",
    "year": 2017,
    "date": "2017-07",
    "pot": 90,
    "winner": "TIE:Andrew:Matt",
    "paid": {
      "Zach": 15,
      "Max": 15,
      "Ben": 15,
      "Matt": 15,
      "Andrew": 15,
      "Marc": 15
    },
    "owners": {
      "Zach": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": -12
          },
          {
            "name": "Tommy Fleetwood",
            "score": 1
          },
          {
            "name": "Phil Mickelson",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Brandt Snedeker",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": null,
        "score": "OUT"
      },
      "Max": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": 4
          },
          {
            "name": "Hideki Matsuyama",
            "score": -2
          },
          {
            "name": "Henrik Stenson",
            "score": -3
          },
          {
            "name": "Branden Grace",
            "score": -4
          }
        ],
        "alternate": null,
        "score": -9
      },
      "Ben": {
        "golfers": [
          {
            "name": "Jon Rahm",
            "score": 3
          },
          {
            "name": "Jason Day",
            "score": 1
          },
          {
            "name": "Thomas Pieters",
            "score": 3
          },
          {
            "name": "Louis Oosthuizen",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": null,
        "score": 7
      },
      "Matt": {
        "golfers": [
          {
            "name": "Rory Mcilroy",
            "score": -5
          },
          {
            "name": "Rafael Cabrera-Bello",
            "score": -5
          },
          {
            "name": "Alex Noren",
            "score": -4
          },
          {
            "name": "Justin Thomas",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": null,
        "score": -14
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Rickie Fowler",
            "score": 0
          },
          {
            "name": "Sergio Garcia",
            "score": 2
          },
          {
            "name": "Brooks Koepka",
            "score": -4
          },
          {
            "name": "Matt Kuchar",
            "score": -10
          }
        ],
        "alternate": null,
        "score": -14
      },
      "Marc": {
        "golfers": [
          {
            "name": "Justin Rose",
            "score": 4
          },
          {
            "name": "Adam Scott",
            "score": 0
          },
          {
            "name": "Paul Casey",
            "score": -3
          },
          {
            "name": "Marc Leishman",
            "score": -4
          }
        ],
        "alternate": null,
        "score": -7
      }
    }
  },
  {
    "slug": "2017-open-tracker",
    "name": "2017 US Open",
    "year": 2017,
    "date": "2017-06",
    "pot": 90,
    "potEstimated": true,
    "winner": "Andrew",
    "paid": {
      "Matt": 15,
      "Ben": 15,
      "Max": 15,
      "Marc": 15,
      "Zach": 15,
      "Andrew": 15
    },
    "owners": {
      "Matt": {
        "golfers": [
          {
            "name": "Dustin Johnson",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Justin Thomas",
            "score": -8
          }
        ],
        "alternate": null,
        "score": -8
      },
      "Ben": {
        "golfers": [
          {
            "name": "Rory McIlroy",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Henrik Stenson",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": null,
        "score": "OUT"
      },
      "Max": {
        "golfers": [
          {
            "name": "Jordan Spieth",
            "score": 1
          },
          {
            "name": "Hideki Matsuyama",
            "score": -12
          }
        ],
        "alternate": null,
        "score": -11
      },
      "Marc": {
        "golfers": [
          {
            "name": "Justin Rose",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Adam Scott",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": null,
        "score": "OUT"
      },
      "Zach": {
        "golfers": [
          {
            "name": "Jason Day",
            "score": "CUT",
            "cut": true
          },
          {
            "name": "Jon Rahm",
            "score": "CUT",
            "cut": true
          }
        ],
        "alternate": null,
        "score": "OUT"
      },
      "Andrew": {
        "golfers": [
          {
            "name": "Sergio Garcia",
            "score": -4
          },
          {
            "name": "Rickie Fowler",
            "score": -10
          }
        ],
        "alternate": null,
        "score": -14
      }
    }
  }
];

// Newest first, by when each was played (not by name). Majors finalized on the
// live page may have no date, so work it out from the name.
function golfMajorDate(m) {
  if (m.date) return m.date;
  const n = m.name || '';
  const month = /masters/i.test(n) ? '04' : /pga/i.test(n) ? '05' : /u\.?s\.? open/i.test(n) ? '06' : /open/i.test(n) ? '07' : '12';
  return m.year + '-' + month;
}
// 2026 majors live in Firebase (golf/history). These were finalized before the
// live page saved who paid what, and with two golfers' scores missed over how
// their names are spelled, so fill that in here.
const GOLF_SAVED_FIXES = {
  'pga-26': {
    paid: { Andrew: 40, Ben: 30, Jared: 40, Marc: 40, Mark: 25, Matt: 25, Zach: 40 },
    golfers: { 'Nicolai Højgaard': { score: 2 } },
  },
  'us-open-26': {
    paid: { Andrew: 25, Ben: 40, Jared: 25, Marc: 25, Mark: 30, Matt: 25, Zach: 25 },
    golfers: { 'J.J. Spaun': { score: 'CUT', cut: true } },
  },
  'open-26': { paid: { Andrew: 25, Ben: 25, Jared: 25, Marc: 25, Mark: 25, Matt: 40, Zach: 40 } },
};
function golfFixSaved(m) {
  const fix = GOLF_SAVED_FIXES[m.slug];
  if (!fix || m.paid) return m;
  const owners = {};
  Object.entries(m.owners).forEach(([o, d]) => {
    owners[o] = { ...d, golfers: d.golfers.map(g => ({ ...g, ...((fix.golfers || {})[g.name] || {}) })) };
  });
  return { ...m, paid: fix.paid, owners };
}
function golfMergeMajors(saved) {
  const live = (saved || []).filter(m => m && m.slug && m.owners).map(golfFixSaved);
  const slugs = new Set(live.map(m => m.slug));
  return [...live, ...GOLF_MAJORS.filter(m => !slugs.has(m.slug))]
    .sort((a, b) => golfMajorDate(b).localeCompare(golfMajorDate(a)));
}

// What each person paid. Without a record, just the $25 entry.
function golfPaid(m) {
  return m.paid || Object.fromEntries(Object.keys(m.owners).map(o => [o, 25]));
}
function golfWinners(m) {
  return !m.winner ? [] : m.winner.startsWith('TIE:') ? m.winner.slice(4).split(':') : [m.winner];
}
// Wins, winnings and money in for everyone: { name: { wins, earned, wagered, net } }
function golfTotals(majors) {
  const t = {};
  const at = o => t[o] || (t[o] = { wins: 0, earned: 0, wagered: 0, net: 0 });
  majors.forEach(m => {
    const winners = golfWinners(m);
    if (!winners.length || !m.owners) return;
    const paid = golfPaid(m);
    const pot = Object.values(paid).reduce((a, b) => a + b, 0);
    Object.keys(m.owners).forEach(o => { at(o).wagered += paid[o] || 0; });
    winners.forEach(o => { at(o).wins += 1 / winners.length; at(o).earned += pot / winners.length; });
  });
  Object.values(t).forEach(x => { x.net = x.earned - x.wagered; });
  return t;
}
