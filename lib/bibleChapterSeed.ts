// Bundled chapters seeded into the in-memory chapter cache at module load so the
// very first time a reader opens the Bible — which always lands on the default
// Genesis 1 — real scripture paints on the first frame, with no network fetch and
// no loading spinner. Genesis 1 in the default translation (nlt) covers the
// first run; kjv/web/asv cover a returning reader resuming Genesis 1 in another
// translation before the on-disk cache has warmed. Keys match cacheKey() in
// bibleApi.ts (`bookId:chapter:translation`).
//
// Regenerate web/asv by re-fetching bible-api.com; nlt and kjv by replaying the
// bible-chapter edge function response — they must carry `blocks` (the reader's
// paragraph layout) and their notices (NLT's Tyndale copyright must ship with
// the text — the reader displays it, and bundling ~31 NLT verses rides on
// Tyndale's gratis-use policy, which requires the notice).
import type { ChapterResponse } from "@/lib/bibleApi";

export const SEED_CHAPTERS: { key: string; data: ChapterResponse }[] = [
  {
    "key": "genesis:1:nlt",
    "data": {
      "verses": [
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 1,
          "text": "In the beginning God created the heavens and the earth."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 2,
          "text": "The earth was formless and empty, and darkness covered the deep waters. And the Spirit of God was hovering over the surface of the waters."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 3,
          "text": "Then God said, “Let there be light,” and there was light."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 4,
          "text": "And God saw that the light was good. Then he separated the light from the darkness."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 5,
          "text": "God called the light “day” and the darkness “night.” And evening passed and morning came, marking the first day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 6,
          "text": "Then God said, “Let there be a space between the waters, to separate the waters of the heavens from the waters of the earth.”"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 7,
          "text": "And that is what happened. God made this space to separate the waters of the earth from the waters of the heavens."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 8,
          "text": "God called the space “sky.” And evening passed and morning came, marking the second day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 9,
          "text": "Then God said, “Let the waters beneath the sky flow together into one place, so dry ground may appear.” And that is what happened."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 10,
          "text": "God called the dry ground “land” and the waters “seas.” And God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 11,
          "text": "Then God said, “Let the land sprout with vegetation—every sort of seed-bearing plant, and trees that grow seed-bearing fruit. These seeds will then produce the kinds of plants and trees from which they came.” And that is what happened."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 12,
          "text": "The land produced vegetation—all sorts of seed-bearing plants, and trees with seed-bearing fruit. Their seeds produced plants and trees of the same kind. And God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 13,
          "text": "And evening passed and morning came, marking the third day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 14,
          "text": "Then God said, “Let lights appear in the sky to separate the day from the night. Let them be signs to mark the seasons, days, and years."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 15,
          "text": "Let these lights in the sky shine down on the earth.” And that is what happened."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 16,
          "text": "God made two great lights—the larger one to govern the day, and the smaller one to govern the night. He also made the stars."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 17,
          "text": "God set these lights in the sky to light the earth,"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 18,
          "text": "to govern the day and night, and to separate the light from the darkness. And God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 19,
          "text": "And evening passed and morning came, marking the fourth day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 20,
          "text": "Then God said, “Let the waters swarm with fish and other life. Let the skies be filled with birds of every kind.”"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 21,
          "text": "So God created great sea creatures and every living thing that scurries and swarms in the water, and every sort of bird—each producing offspring of the same kind. And God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 22,
          "text": "Then God blessed them, saying, “Be fruitful and multiply. Let the fish fill the seas, and let the birds multiply on the earth.”"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 23,
          "text": "And evening passed and morning came, marking the fifth day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 24,
          "text": "Then God said, “Let the earth produce every sort of animal, each producing offspring of the same kind—livestock, small animals that scurry along the ground, and wild animals.” And that is what happened."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 25,
          "text": "God made all sorts of wild animals, livestock, and small animals, each able to produce offspring of the same kind. And God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 26,
          "text": "Then God said, “Let us make human beings in our image, to be like us. They will reign over the fish in the sea, the birds in the sky, the livestock, all the wild animals on the earth, and the small animals that scurry along the ground.”"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 27,
          "text": "So God created human beings in his own image. In the image of God he created them; male and female he created them."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 28,
          "text": "Then God blessed them and said, “Be fruitful and multiply. Fill the earth and govern it. Reign over the fish in the sea, the birds in the sky, and all the animals that scurry along the ground.”"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 29,
          "text": "Then God said, “Look! I have given you every seed-bearing plant throughout the earth and all the fruit trees for your food."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 30,
          "text": "And I have given every green plant as food for all the wild animals, the birds in the sky, and the small animals that scurry along the ground—everything that has life.” And that is what happened."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 31,
          "text": "Then God looked over all he had made, and he saw that it was very good! And evening passed and morning came, marking the sixth day."
        }
      ],
      "blocks": [
        {
          "type": "heading",
          "style": "s1",
          "text": "The Account of Creation"
        },
        {
          "type": "para",
          "style": "m",
          "runs": [
            {
              "verse": 1,
              "text": "In the beginning God created the heavens and the earth."
            },
            {
              "verse": 2,
              "text": "The earth was formless and empty, and darkness covered the deep waters. And the Spirit of God was hovering over the surface of the waters."
            }
          ]
        },
        {
          "type": "para",
          "style": "b",
          "runs": []
        },
        {
          "type": "para",
          "style": "li1",
          "runs": [
            {
              "verse": 3,
              "text": "Then God said, “Let there be light,” and there was light."
            },
            {
              "verse": 4,
              "text": "And God saw that the light was good. Then he separated the light from the darkness."
            },
            {
              "verse": 5,
              "text": "God called the light “day” and the darkness “night.”"
            }
          ]
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 5,
              "text": "And evening passed and morning came, marking the first day."
            }
          ]
        },
        {
          "type": "para",
          "style": "b",
          "runs": []
        },
        {
          "type": "para",
          "style": "li1",
          "runs": [
            {
              "verse": 6,
              "text": "Then God said, “Let there be a space between the waters, to separate the waters of the heavens from the waters of the earth.”"
            },
            {
              "verse": 7,
              "text": "And that is what happened. God made this space to separate the waters of the earth from the waters of the heavens."
            },
            {
              "verse": 8,
              "text": "God called the space “sky.”"
            }
          ]
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 8,
              "text": "And evening passed and morning came, marking the second day."
            }
          ]
        },
        {
          "type": "para",
          "style": "b",
          "runs": []
        },
        {
          "type": "para",
          "style": "li1",
          "runs": [
            {
              "verse": 9,
              "text": "Then God said, “Let the waters beneath the sky flow together into one place, so dry ground may appear.” And that is what happened."
            },
            {
              "verse": 10,
              "text": "God called the dry ground “land” and the waters “seas.” And God saw that it was good."
            },
            {
              "verse": 11,
              "text": "Then God said, “Let the land sprout with vegetation—every sort of seed-bearing plant, and trees that grow seed-bearing fruit. These seeds will then produce the kinds of plants and trees from which they came.” And that is what happened."
            },
            {
              "verse": 12,
              "text": "The land produced vegetation—all sorts of seed-bearing plants, and trees with seed-bearing fruit. Their seeds produced plants and trees of the same kind. And God saw that it was good."
            }
          ]
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 13,
              "text": "And evening passed and morning came, marking the third day."
            }
          ]
        },
        {
          "type": "para",
          "style": "b",
          "runs": []
        },
        {
          "type": "para",
          "style": "li1",
          "runs": [
            {
              "verse": 14,
              "text": "Then God said, “Let lights appear in the sky to separate the day from the night. Let them be signs to mark the seasons, days, and years."
            },
            {
              "verse": 15,
              "text": "Let these lights in the sky shine down on the earth.” And that is what happened."
            },
            {
              "verse": 16,
              "text": "God made two great lights—the larger one to govern the day, and the smaller one to govern the night. He also made the stars."
            },
            {
              "verse": 17,
              "text": "God set these lights in the sky to light the earth,"
            },
            {
              "verse": 18,
              "text": "to govern the day and night, and to separate the light from the darkness. And God saw that it was good."
            }
          ]
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 19,
              "text": "And evening passed and morning came, marking the fourth day."
            }
          ]
        },
        {
          "type": "para",
          "style": "b",
          "runs": []
        },
        {
          "type": "para",
          "style": "li1",
          "runs": [
            {
              "verse": 20,
              "text": "Then God said, “Let the waters swarm with fish and other life. Let the skies be filled with birds of every kind.”"
            },
            {
              "verse": 21,
              "text": "So God created great sea creatures and every living thing that scurries and swarms in the water, and every sort of bird—each producing offspring of the same kind. And God saw that it was good."
            },
            {
              "verse": 22,
              "text": "Then God blessed them, saying, “Be fruitful and multiply. Let the fish fill the seas, and let the birds multiply on the earth.”"
            }
          ]
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 23,
              "text": "And evening passed and morning came, marking the fifth day."
            }
          ]
        },
        {
          "type": "para",
          "style": "b",
          "runs": []
        },
        {
          "type": "para",
          "style": "li1",
          "runs": [
            {
              "verse": 24,
              "text": "Then God said, “Let the earth produce every sort of animal, each producing offspring of the same kind—livestock, small animals that scurry along the ground, and wild animals.” And that is what happened."
            },
            {
              "verse": 25,
              "text": "God made all sorts of wild animals, livestock, and small animals, each able to produce offspring of the same kind. And God saw that it was good."
            }
          ]
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 26,
              "text": "Then God said, “Let us make human beings in our image, to be like us. They will reign over the fish in the sea, the birds in the sky, the livestock, all the wild animals on the earth, and the small animals that scurry along the ground.”"
            }
          ]
        },
        {
          "type": "para",
          "style": "b",
          "runs": []
        },
        {
          "type": "para",
          "style": "qm1",
          "runs": [
            {
              "verse": 27,
              "text": "So God created human beings in his own image."
            }
          ]
        },
        {
          "type": "para",
          "style": "qm2",
          "runs": [
            {
              "verse": 27,
              "text": "In the image of God he created them;"
            }
          ]
        },
        {
          "type": "para",
          "style": "qm2",
          "runs": [
            {
              "verse": 27,
              "text": "male and female he created them."
            }
          ]
        },
        {
          "type": "para",
          "style": "b",
          "runs": []
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 28,
              "text": "Then God blessed them and said, “Be fruitful and multiply. Fill the earth and govern it. Reign over the fish in the sea, the birds in the sky, and all the animals that scurry along the ground.”"
            }
          ]
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 29,
              "text": "Then God said, “Look! I have given you every seed-bearing plant throughout the earth and all the fruit trees for your food."
            },
            {
              "verse": 30,
              "text": "And I have given every green plant as food for all the wild animals, the birds in the sky, and the small animals that scurry along the ground—everything that has life.” And that is what happened."
            }
          ]
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 31,
              "text": "Then God looked over all he had made, and he saw that it was very good!"
            }
          ]
        },
        {
          "type": "para",
          "style": "pm",
          "runs": [
            {
              "verse": 31,
              "text": "And evening passed and morning came, marking the sixth day."
            }
          ]
        }
      ],
      "translation_id": "nlt",
      "copyright": "Holy Bible, New Living Translation, copyright © 1996, 2004, 2015 by Tyndale House Foundation. All rights reserved. Used by permission of Tyndale House Publishers, Carol Stream, Illinois 60188. All rights reserved."
    }
  },
  {
    "key": "genesis:1:web",
    "data": {
      "verses": [
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 1,
          "text": "In the beginning, God created the heavens and the earth.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 2,
          "text": "The earth was formless and empty. Darkness was on the surface of the deep and God’s Spirit was hovering over the surface of the waters.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 3,
          "text": "God said, “Let there be light,” and there was light.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 4,
          "text": "God saw the light, and saw that it was good. God divided the light from the darkness.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 5,
          "text": "God called the light “day”, and the darkness he called “night”. There was evening and there was morning, the first day.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 6,
          "text": "God said, “Let there be an expanse in the middle of the waters, and let it divide the waters from the waters.”\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 7,
          "text": "God made the expanse, and divided the waters which were under the expanse from the waters which were above the expanse; and it was so.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 8,
          "text": "God called the expanse “sky”. There was evening and there was morning, a second day.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 9,
          "text": "God said, “Let the waters under the sky be gathered together to one place, and let the dry land appear”; and it was so.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 10,
          "text": "God called the dry land “earth”, and the gathering together of the waters he called “seas”. God saw that it was good.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 11,
          "text": "God said, “Let the earth yield grass, herbs yielding seeds, and fruit trees bearing fruit after their kind, with their seeds in it, on the earth”; and it was so.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 12,
          "text": "The earth yielded grass, herbs yielding seed after their kind, and trees bearing fruit, with their seeds in it, after their kind; and God saw that it was good.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 13,
          "text": "There was evening and there was morning, a third day.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 14,
          "text": "God said, “Let there be lights in the expanse of the sky to divide the day from the night; and let them be for signs to mark seasons, days, and years;\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 15,
          "text": "and let them be for lights in the expanse of the sky to give light on the earth”; and it was so.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 16,
          "text": "God made the two great lights: the greater light to rule the day, and the lesser light to rule the night. He also made the stars.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 17,
          "text": "God set them in the expanse of the sky to give light to the earth,\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 18,
          "text": "and to rule over the day and over the night, and to divide the light from the darkness. God saw that it was good.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 19,
          "text": "There was evening and there was morning, a fourth day.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 20,
          "text": "God said, “Let the waters abound with living creatures, and let birds fly above the earth in the open expanse of the sky.”\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 21,
          "text": "God created the large sea creatures and every living creature that moves, with which the waters swarmed, after their kind, and every winged bird after its kind. God saw that it was good.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 22,
          "text": "God blessed them, saying, “Be fruitful, and multiply, and fill the waters in the seas, and let birds multiply on the earth.”\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 23,
          "text": "There was evening and there was morning, a fifth day.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 24,
          "text": "God said, “Let the earth produce living creatures after their kind, livestock, creeping things, and animals of the earth after their kind”; and it was so.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 25,
          "text": "God made the animals of the earth after their kind, and the livestock after their kind, and everything that creeps on the ground after its kind. God saw that it was good.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 26,
          "text": "God said, “Let us make man in our image, after our likeness: and let them have dominion over the fish of the sea, and over the birds of the sky, and over the livestock, and over all the earth, and over every creeping thing that creeps on the earth.”\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 27,
          "text": "God created man in his own image. In God’s image he created him; male and female he created them.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 28,
          "text": "God blessed them. God said to them, “Be fruitful, multiply, fill the earth, and subdue it. Have dominion over the fish of the sea, over the birds of the sky, and over every living thing that moves on the earth.”\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 29,
          "text": "God said, “Behold, I have given you every herb yielding seed, which is on the surface of all the earth, and every tree, which bears fruit yielding seed. It will be your food.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 30,
          "text": "To every animal of the earth, and to every bird of the sky, and to everything that creeps on the earth, in which there is life, I have given every green herb for food;” and it was so.\n"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 31,
          "text": "God saw everything that he had made, and, behold, it was very good. There was evening and there was morning, a sixth day.\n"
        }
      ],
      "translation_id": "web"
    }
  },
  {
    "key": "genesis:1:kjv",
    "data": {
      "verses": [
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 1,
          "text": "In the beginning God created the heaven and the earth."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 2,
          "text": "And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 3,
          "text": "And God said, Let there be light: and there was light."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 4,
          "text": "And God saw the light, that it was good: and God divided the light from the darkness."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 5,
          "text": "And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 6,
          "text": "And God said, Let there be a firmament in the midst of the waters, and let it divide the waters from the waters."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 7,
          "text": "And God made the firmament, and divided the waters which were under the firmament from the waters which were above the firmament: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 8,
          "text": "And God called the firmament Heaven. And the evening and the morning were the second day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 9,
          "text": "And God said, Let the waters under the heaven be gathered together unto one place, and let the dry land appear: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 10,
          "text": "And God called the dry land Earth; and the gathering together of the waters called he Seas: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 11,
          "text": "And God said, Let the earth bring forth grass, the herb yielding seed, and the fruit tree yielding fruit after his kind, whose seed is in itself, upon the earth: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 12,
          "text": "And the earth brought forth grass, and herb yielding seed after his kind, and the tree yielding fruit, whose seed was in itself, after his kind: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 13,
          "text": "And the evening and the morning were the third day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 14,
          "text": "And God said, Let there be lights in the firmament of the heaven to divide the day from the night; and let them be for signs, and for seasons, and for days, and years:"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 15,
          "text": "And let them be for lights in the firmament of the heaven to give light upon the earth: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 16,
          "text": "And God made two great lights; the greater light to rule the day, and the lesser light to rule the night: he made the stars also."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 17,
          "text": "And God set them in the firmament of the heaven to give light upon the earth,"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 18,
          "text": "And to rule over the day and over the night, and to divide the light from the darkness: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 19,
          "text": "And the evening and the morning were the fourth day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 20,
          "text": "And God said, Let the waters bring forth abundantly the moving creature that hath life, and fowl that may fly above the earth in the open firmament of heaven."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 21,
          "text": "And God created great whales, and every living creature that moveth, which the waters brought forth abundantly, after their kind, and every winged fowl after his kind: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 22,
          "text": "And God blessed them, saying, Be fruitful, and multiply, and fill the waters in the seas, and let fowl multiply in the earth."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 23,
          "text": "And the evening and the morning were the fifth day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 24,
          "text": "And God said, Let the earth bring forth the living creature after his kind, cattle, and creeping thing, and beast of the earth after his kind: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 25,
          "text": "And God made the beast of the earth after his kind, and cattle after their kind, and every thing that creepeth upon the earth after his kind: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 26,
          "text": "And God said, Let us make man in our image, after our likeness: and let them have dominion over the fish of the sea, and over the fowl of the air, and over the cattle, and over all the earth, and over every creeping thing that creepeth upon the earth."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 27,
          "text": "So God created man in his own image, in the image of God created he him; male and female created he them."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 28,
          "text": "And God blessed them, and God said unto them, Be fruitful, and multiply, and replenish the earth, and subdue it: and have dominion over the fish of the sea, and over the fowl of the air, and over every living thing that moveth upon the earth."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 29,
          "text": "And God said, Behold, I have given you every herb bearing seed, which is upon the face of all the earth, and every tree, in the which is the fruit of a tree yielding seed; to you it shall be for meat."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 30,
          "text": "And to every beast of the earth, and to every fowl of the air, and to every thing that creepeth upon the earth, wherein there is life, I have given every green herb for meat: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 31,
          "text": "And God saw every thing that he had made, and, behold, it was very good. And the evening and the morning were the sixth day."
        }
      ],
      "blocks": [
        {
          "type": "para",
          "style": "p",
          "runs": [
            {
              "verse": 1,
              "text": "In the beginning God created the heaven and the earth."
            },
            {
              "verse": 2,
              "text": "And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters."
            }
          ]
        },
        {
          "type": "para",
          "style": "p",
          "runs": [
            {
              "verse": 3,
              "text": "And God said, Let there be light: and there was light."
            },
            {
              "verse": 4,
              "text": "And God saw the light, that it was good: and God divided the light from the darkness."
            },
            {
              "verse": 5,
              "text": "And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day."
            }
          ]
        },
        {
          "type": "para",
          "style": "p",
          "runs": [
            {
              "verse": 6,
              "text": "And God said, Let there be a firmament in the midst of the waters, and let it divide the waters from the waters."
            },
            {
              "verse": 7,
              "text": "And God made the firmament, and divided the waters which were under the firmament from the waters which were above the firmament: and it was so."
            },
            {
              "verse": 8,
              "text": "And God called the firmament Heaven. And the evening and the morning were the second day."
            }
          ]
        },
        {
          "type": "para",
          "style": "p",
          "runs": [
            {
              "verse": 9,
              "text": "And God said, Let the waters under the heaven be gathered together unto one place, and let the dry land appear: and it was so."
            },
            {
              "verse": 10,
              "text": "And God called the dry land Earth; and the gathering together of the waters called he Seas: and God saw that it was good."
            },
            {
              "verse": 11,
              "text": "And God said, Let the earth bring forth grass, the herb yielding seed, and the fruit tree yielding fruit after his kind, whose seed is in itself, upon the earth: and it was so."
            },
            {
              "verse": 12,
              "text": "And the earth brought forth grass, and herb yielding seed after his kind, and the tree yielding fruit, whose seed was in itself, after his kind: and God saw that it was good."
            },
            {
              "verse": 13,
              "text": "And the evening and the morning were the third day."
            }
          ]
        },
        {
          "type": "para",
          "style": "p",
          "runs": [
            {
              "verse": 14,
              "text": "And God said, Let there be lights in the firmament of the heaven to divide the day from the night; and let them be for signs, and for seasons, and for days, and years:"
            },
            {
              "verse": 15,
              "text": "And let them be for lights in the firmament of the heaven to give light upon the earth: and it was so."
            },
            {
              "verse": 16,
              "text": "And God made two great lights; the greater light to rule the day, and the lesser light to rule the night: he made the stars also."
            },
            {
              "verse": 17,
              "text": "And God set them in the firmament of the heaven to give light upon the earth,"
            },
            {
              "verse": 18,
              "text": "And to rule over the day and over the night, and to divide the light from the darkness: and God saw that it was good."
            },
            {
              "verse": 19,
              "text": "And the evening and the morning were the fourth day."
            }
          ]
        },
        {
          "type": "para",
          "style": "p",
          "runs": [
            {
              "verse": 20,
              "text": "And God said, Let the waters bring forth abundantly the moving creature that hath life, and fowl that may fly above the earth in the open firmament of heaven."
            },
            {
              "verse": 21,
              "text": "And God created great whales, and every living creature that moveth, which the waters brought forth abundantly, after their kind, and every winged fowl after his kind: and God saw that it was good."
            },
            {
              "verse": 22,
              "text": "And God blessed them, saying, Be fruitful, and multiply, and fill the waters in the seas, and let fowl multiply in the earth."
            },
            {
              "verse": 23,
              "text": "And the evening and the morning were the fifth day."
            }
          ]
        },
        {
          "type": "para",
          "style": "p",
          "runs": [
            {
              "verse": 24,
              "text": "And God said, Let the earth bring forth the living creature after his kind, cattle, and creeping thing, and beast of the earth after his kind: and it was so."
            },
            {
              "verse": 25,
              "text": "And God made the beast of the earth after his kind, and cattle after their kind, and every thing that creepeth upon the earth after his kind: and God saw that it was good."
            }
          ]
        },
        {
          "type": "para",
          "style": "p",
          "runs": [
            {
              "verse": 26,
              "text": "And God said, Let us make man in our image, after our likeness: and let them have dominion over the fish of the sea, and over the fowl of the air, and over the cattle, and over all the earth, and over every creeping thing that creepeth upon the earth."
            },
            {
              "verse": 27,
              "text": "So God created man in his own image, in the image of God created he him; male and female created he them."
            },
            {
              "verse": 28,
              "text": "And God blessed them, and God said unto them, Be fruitful, and multiply, and replenish the earth, and subdue it: and have dominion over the fish of the sea, and over the fowl of the air, and over every living thing that moveth upon the earth."
            }
          ]
        },
        {
          "type": "para",
          "style": "p",
          "runs": [
            {
              "verse": 29,
              "text": "And God said, Behold, I have given you every herb bearing seed, which is upon the face of all the earth, and every tree, in the which is the fruit of a tree yielding seed; to you it shall be for meat."
            },
            {
              "verse": 30,
              "text": "And to every beast of the earth, and to every fowl of the air, and to every thing that creepeth upon the earth, wherein there is life, I have given every green herb for meat: and it was so."
            },
            {
              "verse": 31,
              "text": "And God saw every thing that he had made, and, behold, it was very good. And the evening and the morning were the sixth day."
            }
          ]
        }
      ],
      "translation_id": "kjv",
      "copyright": "PUBLIC DOMAIN except in the United Kingdom, where a Crown Copyright applies to printing the KJV. See http://www.cambridge.org/about-us/who-we-are/queens-printers-patent"
    }
  },
  {
    "key": "genesis:1:asv",
    "data": {
      "verses": [
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 1,
          "text": "In the beginning God created the heavens and the earth."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 2,
          "text": "And the earth was waste and void; and darkness was upon the face of the deep: and the Spirit of God moved upon the face of the waters"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 3,
          "text": "And God said, Let there be light: and there was light."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 4,
          "text": "And God saw the light, that it was good: and God divided the light from the darkness."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 5,
          "text": "And God called the light Day, and the darkness he called Night. And there was evening and there was morning, one day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 6,
          "text": "And God said, Let there be a firmament in the midst of the waters, and let it divide the waters from the waters."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 7,
          "text": "And God made the firmament, and divided the waters which were under the firmament from the waters which were above the firmament: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 8,
          "text": "And God called the firmament Heaven. And there was evening and there was morning, a second day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 9,
          "text": "And God said, Let the waters under the heavens be gathered together unto one place, and let the dry land appear: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 10,
          "text": "And God called the dry land Earth; and the gathering together of the waters called he Seas: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 11,
          "text": "And God said, Let the earth put forth grass, herbs yielding seed, [and] fruit-trees bearing fruit after their kind, wherein is the seed thereof, upon the earth: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 12,
          "text": "And the earth brought forth grass, herbs yielding seed after their kind, and trees bearing fruit, wherein is the seed thereof, after their kind: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 13,
          "text": "And there was evening and there was morning, a third day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 14,
          "text": "And God said, Let there be lights in the firmament of heaven to divide the day from the night; and let them be for signs, and for seasons, and for days and years:"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 15,
          "text": "and let them be for lights in the firmament of heaven to give light upon the earth: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 16,
          "text": "And God made the two great lights; the greater light to rule the day, and the lesser light to rule the night: [he made] the stars also."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 17,
          "text": "And God set them in the firmament of heaven to give light upon the earth,"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 18,
          "text": "and to rule over the day and over the night, and to divide the light from the darkness: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 19,
          "text": "And there was evening and there was morning, a fourth day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 20,
          "text": "And God said, Let the waters swarm with swarms of living creatures, and let birds fly above the earth in the open firmament of heaven."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 21,
          "text": "And God created the great sea-monsters, and every living creature that moveth, wherewith the waters swarmed, after their kind, and every winged bird after its kind: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 22,
          "text": "And God blessed them, saying, Be fruitful, and multiply, and fill the waters in the seas, and let birds multiply on the earth."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 23,
          "text": "And there was evening and there was morning, a fifth day."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 24,
          "text": "And God said, Let the earth bring forth living creatures after their kind, cattle, and creeping things, and beasts of the earth after their kind: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 25,
          "text": "And God made the beasts of the earth after their kind, and the cattle after their kind, and everything that creepeth upon the ground after its kind: and God saw that it was good."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 26,
          "text": "And God said, Let us make man in our image, after our likeness: and let them have dominion over the fish of the sea, and over the birds of the heavens, and over the cattle, and over all the earth, and over every creeping thing that creepeth upon the earth."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 27,
          "text": "And God created man in his own image, in the image of God created he him; male and female created he them."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 28,
          "text": "And God blessed them: and God said unto them, Be fruitful, and multiply, and replenish the earth, and subdue it; and have dominion over the fish of the sea, and over the birds of the heavens, and over every living thing that moveth upon the earth."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 29,
          "text": "And God said, Behold, I have given you every herb yielding seed, which is upon the face of all the earth, and every tree, in which is the fruit of a tree yielding seed; to you it shall be for food:"
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 30,
          "text": "and to every beast of the earth, and to every bird of the heavens, and to everything that creepeth upon the earth, wherein there is life, [I have given] every green herb for food: and it was so."
        },
        {
          "book_name": "Genesis",
          "chapter": 1,
          "verse": 31,
          "text": "And God saw everything that he had made, and, behold, it was very good. And there was evening and there was morning, the sixth day."
        }
      ],
      "translation_id": "asv"
    }
  }
];;;
