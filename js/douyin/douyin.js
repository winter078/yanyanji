/* ==========================================================================
   🎵 音符 · 角色短视频壳（v1：首页推荐流 + 主页）
   内容模型：小手机里的角色在音符上开号，会发作品、有粉丝
   画面：先用本地素材 assets/douyin/*.jpg，后续接生图模型
   ========================================================================== */
(function () {
  'use strict';

  var KEY = 'momo_douyin_v1';

  /* 预置画面（本地素材，720 宽已压过）。后面接生图时替换这个数组即可 */
  var IMG = [
    'assets/douyin/1.jpg?v=20261226-0153a',
    'assets/douyin/2.jpg?v=20261226-0153a',
    'assets/douyin/3.jpg?v=20261226-0153a',
    'assets/douyin/4.jpg?v=20261226-0153a',
    'assets/douyin/5.jpg?v=20261226-0153a',
    'assets/douyin/6.jpg?v=20261226-0153a'
  ];

  var AVA_IMG = [
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDABALDA4MChAODQ4SERATGCcZGBYWGDAiJBwnOTI8OzgyNzY/R1pMP0NVRDY3TmtPVV1gZWZlPUtvd25idlpjZWH/2wBDARESEhgVGC4ZGS5hQTdBYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWH/wAARCAA4ADgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCyAcgmrKKqgZOM9KrFzjFJvJIyelO5s4lo4zwRxUM2COKNwA+Q5z1zTQygYYHNFxqIIMcHg0jnHFKzhvQUzaT1JNLmK5L7DM0U4KAaKOYXIKUI9aQgjrU21u1IY29Kx50dHs2RCnHa3XOakEftSFBnuPwqPaI1VN2I8enFABY4zU21PQ0/dtGFj/OqUyXCxEkJPaipRu9cfSiq5jPkYsjJGu53VV9WIApOGG4EEHoQa82eWVgAzMQBgDPAFaNnrl3Z2jQQqgJbduI6fh0rKVKVtAjiYt6o7fbS7Tjvj6Vzlr4scYFxbAn+8h/oa0n8R2xiQi3nBxz8mawlCd9jpjWg9i+QfWlC+9YkviqFAdlvIzdtwAqnceLLt0Zbe3SMnox+YgVcYVOxE69NdR2u67NFcm3s5NgThmxzn0ormnLSOWJyx5JNFdaikjz51JSd0y89kFxgkk1ftNLhaHc6bmz3JooqZNpGlKCb1Nm0sLaIArEgPrt5rRmjjEMOF52nPTnmiiuGcnc9JRSSSMfU9QtLIbHiEspHC8HH1rl53Z5Wzt3MednAH0oortpr3Uzza8m5tdidrZCMrw2OoooorUwP/9k=',
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDABALDA4MChAODQ4SERATGCcZGBYWGDAiJBwnOTI8OzgyNzY/R1pMP0NVRDY3TmtPVV1gZWZlPUtvd25idlpjZWH/2wBDARESEhgVGC4ZGS5hQTdBYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWH/wAARCAA4ADgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDv6gkKq3U0y2uhJGGJ4I4qLUL2KziEkqswJwNozUXuVawy8s4L2Ly5kV+6BvWuU1TQZLRAQxQTEh3U4jQdh1yTnvV+71yCS5gubRxmNTu3nHH0/SsHU9UV28zyo5X3ZYsxYKfRR6VdiSAQz3MeDdJK6D7hOMqOlaItbu7tEniuLWMRKywpGnA5Hf149K577fM0jsoCl+uOlbFppkMdiWvbuUYAcxI+PLB4yfeqWpLMcRukzwai0sY3ZIznOKK07jQpFzO90k0IxubaSy/hRRYDoINSZZRgDacAD0Aq4+pSNHIibXbB4PeuaSQ5z0NLNMqwsGmdQeydWqXEu4XMId98tusS9WfoB9fesy9a0Z2WBWKA8bRgH/62alvdSj0/FnJaPKSis5aUqfmGeMd+e9SwadDe28M9vIyJIcfOpyp9Dj+fek+4JGUUHHsegpJmYEBpB8xG4Z/nWrLo7xuUW6gK4yTkqQPp3qaaCD7LJbwgjamST1b3NTzLoPlfUyre5u7dCkEronP3Tkc0U5rcuQ4UKuPyzRWhBdfzo3KSRPn0qW0HnXcELRnYzhcHr1rai0WEKULPIfVhk/nU9npEVvdRy45QllBPtVtaCRxWvia51iedojiRzt47A4H8q3dFIudLMPKsAVYdCK2Li1hmcOyAkEkVUmsWMpktJTDKccgZB9iO9Z3LMyPR5reSQLLJKD8wV+fyNMZRDDcuScyIQSf4eK6dRtwD1xzWPq0HE4UhQ0THJ6dKhx1ui1LSxm2uwwROFJLL+WB0oq5odpLNYRnz4oCM/K6Dd+ZordGJ3G6NgdhJ/CoLjMUDy/3RnFFFYS0TNY6tGSJQQCOQaaHw2MUUU7iHlwASx6VnGX7VfIB93OB70UUm9UiorRstmyGaKKK6rI57n//Z',
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDABALDA4MChAODQ4SERATGCcZGBYWGDAiJBwnOTI8OzgyNzY/R1pMP0NVRDY3TmtPVV1gZWZlPUtvd25idlpjZWH/2wBDARESEhgVGC4ZGS5hQTdBYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWH/wAARCAA4ADgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDGmsJG3EksPeoWsivVePauz+xx7DkDpVa4s48HAFcKmdrgYenQNC6zfNt9c9BXTYja2K53KOQM81mW8DIxESFjnv0FaPlnawkXaPUd60vcm1jFvBwZN2cnjjpWPO7hutbV9KpVlGPlPasachmJqkiGyDzX9qKMUVViLnf7xioJmBFR+ZUUknFc1jquWI5BCPlPvSyyEoctyRwKpCV+i7c9OamddyKWO0/1rVGbMW8MiOd4xms98VfvnDvuz096ypGZuQcAnFXexm1cjmkIwEIyaKiaPDjviii4rHY+ZnuaYTuwPWpgbbd8qyuT64FDyRJFvKxwx/8APSQk5+g71jexulcbGihgO/rVmbiPb1JFU476DzAqebKTzwoUfhVs3PB/csSP9qqUhWOeukcPkqQOlZzttUDuOtdLcz2hUiZJFB65UN/gaqSaTa3qb7SccDovOPqDyKTkgUTnwsrKXdcL60Vbv4JLS3Mch+YMOR0YdqKuOquRLR2NOx1T7RcKJ08kMOEwRkeoz1p5WSTVZZ59jKuVRWPAXtgfSiiuat7raRvS95XYTgw5e1OT14OMe1Rm/ndj5ZVgOvOPwzRRVxirGVVu+5O96Hh+5+7JGQ4+8frUE7lpFuLVGikXnr09vf6UUVnJcuqNoarUdqM8NxdKnzHYvJQAqGPWiiircnHRAoqWrP/Z',
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDABALDA4MChAODQ4SERATGCcZGBYWGDAiJBwnOTI8OzgyNzY/R1pMP0NVRDY3TmtPVV1gZWZlPUtvd25idlpjZWH/2wBDARESEhgVGC4ZGS5hQTdBYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWH/wAARCAA4ADgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDjR0FXNPOYRWWA56Lirlo7xJjaDWTNkbEZIq3EQe9ZtuLmU/u7aRvoK6XQ7FSxkvoyhXlVODms20Wky3pWkGXE1wMJ1C+tamqkRaZKFGBjAq0lym0YkGPcVmeIr6KPTijSJuc4A709LaEa31OYZqKrmZT0wfxopjMc2kinBRgfQitHTrfUITvt7V2Hq0WR+Zrt5pIbdfNCKkYHLEc1lpqMl9eGJT5iq3B6D8fU9ai19y79htpPqTgC4igUemTu/IZq/skKkoqZHB3ZUfnWdJqMoe4S2QEQMVKr95iO4/wrDuddvZEaOS1ljU9PlPSlyRG5SOoae5UEGBRjuh3CsfWZHliXc2efSs2zubtYnvjK0KJyoPVz/hXSx/Y9S05LmeEbshXZOOfWnawrs49o8noKK6s6JZS8xbz/ALrcj8DRU81iuW5z13q11qdw7zMEhj+7GvTPqfU1v+Frc/Z1m2nc7lvwHT9TXKzwS2lxcW8yMjnDAEckV1WhuLvQ57ZJmjcrgMvUA9cfrWrMzFnnjGr30iSqtu0zEHPXnn9a0LSVZgxLBogGbdnoAeP0FZM2mS6VKILgAwOf3cw+649PY+1aOjqIRLAzhVlGevbuv41nJXNIsg1+OM2AmtJFaIn5gD2rS8LBZ0uLZvuSR4Ppz3rG165RozZWzK43ZDA85/wrofDcPkWazSDa2ACe2B1ppNLUmTu9DJtNRlgmaJmO+JijD1xRU8Wlm/vZLgZjVnLuT3ye1FP0DTqXnNnqqLHdKNpTfHKOGT+8M/Xt6VmNY32hS+fCTPbfe3oOUyOpFFFMkv2+oWuoW7RTqrxSL8yn7uc8H2+orLvtKlso3eKWaW1BwyBsMn+97e4oopDLek2+n3aMj28KEfddT8xrW+zsYxGWCp3APXHOP/1UUUkhsluLqDTbQzznYq8KuOS3oBRRRVEn/9k=',
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDABALDA4MChAODQ4SERATGCcZGBYWGDAiJBwnOTI8OzgyNzY/R1pMP0NVRDY3TmtPVV1gZWZlPUtvd25idlpjZWH/2wBDARESEhgVGC4ZGS5hQTdBYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWH/wAARCAA4ADgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDlE0XUGHFnL/3waU6LqCjmzlH/AAA16bGsWBhh+dK/lAcuP++q8T+0qu/KdXsY9zzFNHvpBlbSQj/cNP8A7D1D/nzk/wC+DXpcKoRwQak2LR/aNR7RQvYxPMP7C1D/AJ85f++DUbaReqwVrWXJ6fIa9U2rUMgQNyaP7RqLeKD2MTzI6NfgZ+xy/wDfs0V6htUjr+tFP+0qv8qD2Me551DrN8VxHbwke1qppGv72ZmVrVMjqBajirejR3ZgE1tas3lscssoB7dqvW8+qzXt21tEGY7Cwa4AP3f1r1NG7WI5pW3ZTstV1hNkKb1UcDdBnAqa41vWYZSm4sAcBhb4BrQhl1zziDZncACcXA6U6afWGlEYsDuxu5uRyM1k6NN68i/AXM+5lHX9aUElGwBk/wCj1DLq2q3KjzI2dDzg2/yn0rVuJtbEEgezwpVgT9oHoa07K3naxgAuCP3a45PoKFSprVQX4Du+5y/9pagowLRP/ASiuvS1uXDD7UM+5OaK1+Qc0v5mctoOrQWEHkSh2ZmLAg9BV6JI31K7k2/KWT3HK1ycT4uY2MjIB1KDJq0135l2x3nHy8ng8DHapnTjJsmMmkdtYxwm5chGC+WOqn1PtTybf+0wNvHk9Md91YdnqM0YwlwuRAACc88/qah+0yzXjIkpSXZjeAfXPQVn7KOyL5n1Og1FIfLlKADAYdD/AHGpkJhOlWxIC5jUc5yeB6VyGo/2pAjSyX0suOoO4HB+oqbStQvI0DSuk8JAADHkemPpVexXKHtHc664dBGq220SEhQSMD3OTRXKXGqssqTBjgZKqz7iD6Y7CinGjGwe0ZglmAweDmm5IYbj15oordbmJpRXDbMqxB2gZBx+lW42lklBZRxEfQcfSiisZaamqIdXmeSz2lhxjooAI544ArPtbho7coBxnPSiitIpWIk9SOWRnYZPUUUUVaRLZ//Z',
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDABALDA4MChAODQ4SERATGCcZGBYWGDAiJBwnOTI8OzgyNzY/R1pMP0NVRDY3TmtPVV1gZWZlPUtvd25idlpjZWH/2wBDARESEhgVGC4ZGS5hQTdBYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWH/wAARCAA4ADgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDg8/7Ipd31H41bbTrxf+WJP0IqM2lyPvQSf9809R2IC2epP400gHvUxikH3o3H1U1PJYvHZJdFk2OxUDd8wPuKlu24WKWSOhpwY+lG0e1IRimIkJRojuz5uc59R70VGGxwTkUUAdobpcEMoI/lVeRwx+TgU/yhjqGP1pv2cNJEsibkZsbRJsJ4Pem6kYq52KnKTsNDjGCOfUUpCtwRke4otYt1rExR2JQHOc1bXItpYvKCq+PnPUfQ9ql1UHsmZ01vbvszCvLgHgCqGqWMUUImhUJg7WA7+9ak1ptRWE77d6gnd0yfcVW1a32aezi4d8MPlJB7/SnzpkSpuzZnabYw3iy+aXBXGNtFWtAOz7Rzz8p6fWinfyJhBON2adoUvCTDKjIAM8c554p1/piXdv5IlKHcG3YB/SucstQms8+Xgq3JVhkGta212F3/ANIRl/3eR/jXPNTvdM6adWlJWluX4bSKCFEZCxVQu4P1/CmmFeg3Y9Nxqa3urSZF2yRyMzEAF8Hr+dW1li8oOY4ApGdxk4xXM6ri9jp5ItaGNd2yIsLqORKn8ZPU4o1WBl024JI+VxwPqKl1u/SH7OwAljLDmNuFYMD07nGal1mXdpl0oxhiD93H92tI1Z+75mM4QtK3Yx9CeJJLgzMQBGG4OM4zRWX3/Ciulwu73OSFbljaxFgkZ2kDOM0E4HqfeiirOccGIJ54HcGnLKcDk+mKKKB3JUuZUi8uOQqu4Pj3HQ0+aeaVsyyF2Y8kHg8fzoopWW4+Z2tcZBF9ouUiBxlsMfQfjRRRUyk0JK5//9k='
  ];

  var S = null;
  var MEDIA_KEY = 'momo_douyin_media';
  var MEDIA = {};
  var curView = 'home';
  var curAcc = 'me';
  var booted = false;

  /* ---------------- 小工具 ---------------- */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function num(n) {
    n = Number(n) || 0;
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    return String(n);
  }

  function hash(s) {
    var h = 0, i;
    s = String(s || '');
    for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }
  function dnum(seed) {
    var h = hash(seed);
    return String(100000000 + (h % 900000000)).slice(0, 9);
  }

  function role() {
    try {
      if (typeof window.getActiveCharacter === 'function') return window.getActiveCharacter();
    } catch (e) {}
    return null;
  }
  function appDataRef() {
    try { if (typeof window.appData !== 'undefined' && window.appData) return window.appData; } catch (e) {}
    try { if (typeof appData !== 'undefined' && appData) return appData; } catch (e) {}
    return null;
  }
  function meName() {
    var a = appDataRef();
    if (a) {
      var n = String(a.userNickname || '').trim();
      if (n && n !== 'user') return n;
      var h = a.hero || {};
      if (h.userName && h.userName !== 'user') return h.userName;
    }
    try {
      var ls = (localStorage.getItem('momo_user_nick') || '').trim();
      if (ls) return ls;
    } catch (e) {}
    return '我';
  }
  function meAvatar() {
    var a = appDataRef();
    if (a && a.heroAvatar) return a.heroAvatar;
    try {
      var ls = localStorage.getItem('momo_hero_avatar');
      if (ls) return ls;
    } catch (e) {}
    return '';
  }

  /* 角色的简介：只读签名类短字段，绝不把提示词/人设原文搬上主页 */
  function roleBio(c) {
    if (!c) return '';
    var keys = ['signature', 'sign', 'motto', 'tagline', 'intro', 'bio'];
    for (var i = 0; i < keys.length; i++) {
      var v = String(c[keys[i]] || '').trim();
      if (!v) continue;
      if (v.length > 34) continue;
      if (/(你是|你是a|扮演|设定|人设|提示词|系统|不要出戏|严格遵守|AI助手|不要ooc|ooc|在线伴侣|随时对话|点击开始|未设置|默认签名)/i.test(v)) continue;
      return v;
    }
    return '';
  }

  /* ---------------- 数据 ---------------- */
  /* 预置作品各配一首能直接播出声音的歌（数字 id 是网易云歌曲 id），首页刷到哪条就放哪首 */
  var SEED_BGM = {
    p1: { id: '3414449762', name: 'Brand New', artist: 'm9/Rin/IceTeeth', cover: 'https://p3.music.126.net/xlqlzvQvqnRMd1nqWnzguQ==/109951173671249565.jpg', fee: 8 },
    p2: { id: '3412646418', name: '纸飞机', artist: '冰凝伞/m9/阴雨天', cover: 'https://p3.music.126.net/QArlShe4W638Ru1J-HKc2Q==/109951173652463026.jpg', fee: 8 },
    p3: { id: '3415652573', name: 'MELTING SNOW 雪融', artist: '曹唐果TANGGUO', cover: 'https://p4.music.126.net/NC9DtAnlrNU4N0HMs1YejQ==/109951173669904417.jpg', fee: 8 },
    p4: { id: '3418047421', name: '失序爱', artist: 'Bunny killer', cover: 'https://p4.music.126.net/4Tb4O8ZnVEY37mmTbxvDCw==/109951173713468834.jpg', fee: 0 },
    p5: { id: '3419935234', name: 'Butterfly Girl', artist: 'phifi', cover: 'https://p4.music.126.net/0qkqDEWBqIMFwFAgo2a5GA==/109951173735118616.jpg', fee: 8 },
    p6: { id: '3469842631', name: '幻恋', artist: '极品贵女彐', cover: 'https://p4.music.126.net/CipjlInkK0d3u5me76dfQA==/109951174408602678.jpg', fee: 8 }
  };
  function seed() {
    var c = role();
    var rname = (c && c.name) ? String(c.name) : '角色';
    var ravatar = (c && c.avatar) ? String(c.avatar) : '';
    var rbio = roleBio(c);
    if (!rbio) rbio = '随手拍一点，剩下的写在心里。';

    var h = hash(rname);

    var accs = [
      {
        id: 'me', isMe: true, name: meName(), handle: dnum('me-' + meName()),
        avatar: meAvatar(), avPos: '50% 40%',
        bio: '记录一点日常', likes: 0, follows: 1, fans: 0, mutual: 1
      },
      {
        id: 'role', isRole: true, name: rname, handle: dnum('role-' + rname),
        avatar: ravatar, avPos: '50% 70%',
        bio: rbio, likes: 2000 + (h % 78000),
        follows: 20 + (h % 60), fans: 300 + (h % 2400), mutual: 1
      },
      {
        id: 'a1', name: '小满在散步', handle: '558078449',
        avatar: '', avPos: '40% 62%', img: 0,
        bio: '下班后的散步时间，是一天里最轻的时候。',
        likes: 29000, follows: 89, fans: 2459, mutual: 0
      },
      {
        id: 'a2', name: '豆豆是只柴', handle: '234917806',
        avatar: '', avPos: '50% 26%', img: 1,
        bio: '一只不会看镜头的柴犬',
        likes: 88000, follows: 42, fans: 12093, mutual: 0
      },
      {
        id: 'a3', name: '一碗热汤', handle: '771205533',
        avatar: '', avPos: '50% 58%', img: 2,
        bio: '一个人也要好好吃饭',
        likes: 19000, follows: 137, fans: 3861, mutual: 0
      },
      {
        id: 'a4', name: '橘座今天也很困', handle: '316640278',
        avatar: '', avPos: '50% 46%', img: 3,
        bio: '每天睡 20 小时，剩下的时间吃饭',
        likes: 51000, follows: 65, fans: 9740, mutual: 0
      },
      {
        id: 'a5', name: '晚八点下班', handle: '902338471',
        avatar: '', avPos: '45% 66%', img: 5,
        bio: '下班路上的天空收集者',
        likes: 22000, follows: 210, fans: 5120, mutual: 0
      }
    ];

    var posts = [
      {
        id: 'p1', acc: 'a1', img: 0,
        text: '下班绕了远路，晚霞刚好在等我',
        tags: ['城市散步', '晚霞'],
        likes: 29000, cmts: 1637, saves: 1820, shares: 640,
        time: '14小时前', music: '原声 - 小满在散步'
      },
      {
        id: 'p2', acc: 'role', img: 4,
        text: '路过便利店，灯还亮着。想问问你今天吃了没。',
        tags: ['夜里散步'],
        likes: 1200 + (h % 800), cmts: 30 + (h % 60), saves: 40 + (h % 90), shares: 8 + (h % 20),
        time: '2小时前', music: '原声 - ' + rname
      },
      {
        id: 'p3', acc: 'a2', img: 1,
        text: '第一次见雪，抬头看了好久，鼻子上落了雪都不知道',
        tags: ['柴犬', '下雪了'],
        likes: 88000, cmts: 2311, saves: 4602, shares: 913,
        time: '3天前', music: '原声 - 豆豆是只柴'
      },
      {
        id: 'p4', acc: 'a3', img: 2,
        text: '降温了就该吃这个。炖了两个小时，汤是奶白色的',
        tags: ['一人食', '砂锅', '冬天要好好吃饭'],
        likes: 19000, cmts: 886, saves: 2310, shares: 402,
        time: '6小时前', music: '原声 - 一碗热汤'
      },
      {
        id: 'p5', acc: 'a4', img: 3,
        text: '它把自己卷成一个球，然后睡着了。叫它也不应',
        tags: ['橘猫', '毛毯'],
        likes: 51000, cmts: 1204, saves: 3820, shares: 556,
        time: '1天前', music: '原声 - 橘座今天也很困'
      },
      {
        id: 'p6', acc: 'a5', img: 5,
        text: '红灯 90 秒，天空给我看了 180 度的晚霞',
        tags: ['下班路上', '城市黄昏'],
        likes: 22000, cmts: 742, saves: 1580, shares: 288,
        time: '昨天', music: '原声 - 晚八点下班'
      }
    ];

    /* 预置作品各带一首歌 */
    for (var bi = 0; bi < posts.length; bi++) {
      var sg = SEED_BGM[posts[bi].id];
      if (sg) { posts[bi].song = sg; posts[bi].music = sg.name + ' - ' + sg.artist; }
    }

    return {
      v: 1,
      accounts: accs,
      posts: posts,
      bgmSeeded: 1,
      liked: {},
      saved: {},
      follow: { a3: true, a4: true },
      history: ['p1', 'p3', 'p5', 'p4', 'p6'],
      pool: []
    };
  }

  /* 老数据补歌：只补预置的那几条，且只补一次（她自己改过/删过的就不再动） */
  function attachSeedBgm(o) {
    if (!o || o.bgmSeeded) return o;
    for (var id in SEED_BGM) {
      var p = null;
      for (var i = 0; i < o.posts.length; i++) if (o.posts[i].id === id) { p = o.posts[i]; break; }
      if (p && !p.song) { p.song = SEED_BGM[id]; p.music = SEED_BGM[id].name + ' - ' + SEED_BGM[id].artist; }
    }
    o.bgmSeeded = 1;
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
    return o;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && o.v === 1 && o.accounts && o.posts) {
          /* 「我」这一栏实时跟随本机的昵称与头像 */
          var me = o.accounts.filter(function (x) { return x.id === 'me'; })[0];
          /* 用户自己在音符里改过的名字/头像要锁住，不能再被小手机昵称覆盖 */
          if (me) {
            if (!me.customName) me.name = meName();
            if (!me.customAva) me.avatar = meAvatar() || me.avatar;
          }
          var r = o.accounts.filter(function (x) { return x.id === 'role'; })[0];
          var c = role();
          if (r && c) {
            r.name = String(c.name || r.name);
            r.avatar = String(c.avatar || r.avatar);
          }
          if (!o.comments) o.comments = {}
          if (!o.pool) o.pool = [];
          if (!o.auto) o.auto = { on: false, every: 30, last: 0, lastMood: '' };
          if (!o.notis) { o.notis = seedNotis(o); o.notiRead = 0; }
          attachSeedBgm(o);
          return o;
        }
      }
    } catch (e) {}
    var s0 = seed();
    if (!s0.auto) s0.auto = { on: false, every: 30, last: 0, lastMood: '' };
    if (!s0.notis) { s0.notis = seedNotis(s0); s0.notiRead = 0; }
    return s0;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }

  function accOf(id) {
    for (var i = 0; i < S.accounts.length; i++) if (S.accounts[i].id === id) return S.accounts[i];
    return S.accounts[0];
  }
  function postOf(id) {
    for (var i = 0; i < S.posts.length; i++) if (S.posts[i].id === id) return S.posts[i];
    return null;
  }

  /* 头像：用整张照片裁一小块，看起来才像真人头像 */
  /* 没上传头像时的占位（CSS .dy-ava-ph 负责画） */

  function avaStyle(acc) {
    if (acc.avatar) {
      return "background-image:url('" + acc.avatar + "');background-size:cover;background-position:center;background-repeat:no-repeat";
    }
    if (acc.isMe || acc.isRole) return '';
    var idx = (acc.img != null) ? acc.img : (hash(acc.id) % AVA_IMG.length);
    if (!(idx >= 0 && idx < AVA_IMG.length)) idx = 0;
    return "background-image:url('" + AVA_IMG[idx] + "');background-position:" + (acc.avPos || '50% 50%');
  }
  function avaCls(acc) {
    return (!acc.avatar && (acc.isMe || acc.isRole)) ? ' dy-ava-ph' : '';
  }

  function likeCount(p) {
    return p.likes + (S.liked[p.id] ? 1 : 0);
  }

  /* 作品画面：数字 = 本地素材池下标，字符串 = 外部图片地址（生图结果直接塞这里） */
  function picOf(p) {
    if (!p) return IMG[0];
    if (typeof p.img === 'string' && p.img) {
      /* m:xxx = 用户从手机相册传上来的图，存在单独的媒体池里 */
      if (p.img.indexOf('m:') === 0) return MEDIA[p.img.slice(2)] || IMG[0];
      return p.img;
    }
    var i = Number(p.img);
    if (!isFinite(i) || i < 0 || i >= IMG.length) i = 0;
    return IMG[i];
  }

  /* ---------------- 图标 ---------------- */
  var I = {
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9"><path d="M12 20.4l-1.5-1.36C5.4 14.5 2.4 11.79 2.4 8.44 2.4 5.76 4.5 3.7 7.2 3.7c1.53 0 3 .71 3.96 1.84l.84 1 .84-1A5.16 5.16 0 0 1 16.8 3.7c2.7 0 4.8 2.06 4.8 4.74 0 3.35-3 6.06-8.1 10.6z"/></svg>',
    cmt: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9"><path d="M21 11.6c0 4.3-4 7.8-9 7.8-1.08 0-2.12-.16-3.07-.46L4 21l1.3-3.6A7.35 7.35 0 0 1 3 11.6C3 7.3 7 3.8 12 3.8s9 3.5 9 7.8z"/><circle cx="8.6" cy="11.6" r="1" fill="#fff" stroke="none"/><circle cx="12" cy="11.6" r="1" fill="#fff" stroke="none"/><circle cx="15.4" cy="11.6" r="1" fill="#fff" stroke="none"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9"><path d="M12 3.6l2.72 5.5 6.08.89-4.4 4.29 1.04 6.05L12 17.47l-5.44 2.86 1.04-6.05-4.4-4.29 6.08-.89z"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3.6L10.4 14.2"/><path d="M21 3.6l-6.8 17.2-3.8-6.6-6.6-3.8z"/></svg>',
    music: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d="M9.2 17.4V6.6l8.8-2v10.8"/><circle cx="6.9" cy="17.4" r="2.4"/><circle cx="15.7" cy="15.4" r="2.4"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="10.6" cy="10.6" r="6.6"/><path d="M15.4 15.4L21 21"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h11"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4.5L7.5 12 15 19.5"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="#fff"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M8 5.5v13l11-6.5z"/></svg>',
    order: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7"><rect x="5" y="3.6" width="14" height="16.8" rx="2.2"/><path d="M8.4 8.2h7.2M8.4 11.8h7.2M8.4 15.4h4.4"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7"><rect x="2.8" y="6.4" width="12.8" height="11.2" rx="2.4"/><path d="M15.6 11l5.6-3.2v8.4L15.6 13z"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7"><rect x="3" y="6" width="18" height="12.6" rx="2.6"/><path d="M3 9.6h18"/><circle cx="17" cy="14.4" r="1.1" fill="#fff" stroke="none"/></svg>',
    face: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7"><circle cx="12" cy="12" r="8.6"/><circle cx="9.2" cy="10.2" r="1" fill="#fff" stroke="none"/><circle cx="14.8" cy="10.2" r="1" fill="#fff" stroke="none"/><path d="M8.8 14.4c.9 1.2 2 1.8 3.2 1.8s2.3-.6 3.2-1.8"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7"><rect x="3.6" y="3.6" width="7" height="7" rx="1.4"/><rect x="13.4" y="3.6" width="7" height="7" rx="1.4"/><rect x="3.6" y="13.4" width="7" height="7" rx="1.4"/><rect x="13.4" y="13.4" width="7" height="7" rx="1.4"/></svg>'
  };

  /* 一张图可能是 m: 引用（相册上传，存在媒体池）或本地路径或序号 */
  function picUri(u) {
    if (u === undefined || u === null || u === '') return IMG[0];
    if (typeof u === 'string' && u.indexOf('m:') === 0) return MEDIA[u.slice(2)] || IMG[0];
    if (typeof u === 'number' || (typeof u === 'string' && /^\d+$/.test(u))) return picOf({ img: u });
    return String(u);
  }

  /* 一条作品的整套图；老数据只有单张 img 也能用 */
  function postImgs(p) {
    if (p && p.imgs && p.imgs.length) return p.imgs.slice();
    return p ? [p.img] : [];
  }

  /* 首页流里的画面：多图就做一层横向吸附滚动，右上角显示 1/2 */
  function swipeHtml(p, eager) {
    var list = postImgs(p);
    function srcOf(u) {
      var uri = picUri(u);
      return eager ? ' src="' + uri + '" loading="eager"' : ' data-cover="' + uri + '"';
    }
    if (list.length < 2) return '<img class="dy-cover"' + srcOf(list[0] || p.img) + ' alt="">';
    return '<div class="dy-swipe">' + list.map(function (u) {
      return '<img class="dy-cover dy-sw-img"' + srcOf(u) + ' alt="">';
    }).join('') + '<span class="dy-swnum"><b>1</b>/' + list.length + '</span></div>';
  }

  /* 首页只在需要时把封面填上：第一条立刻下，其余滑到跟前就下。
     慢网时首屏只要一张图的钱，别六张一起抢带宽 */
  function fillOneSlide(sl) {
    if (!sl) return;
    var pics = sl.querySelectorAll('img[data-cover]');
    for (var j = 0; j < pics.length; j++) {
      pics[j].src = pics[j].getAttribute('data-cover');
      pics[j].removeAttribute('data-cover');
    }
    var disc = sl.querySelector('[data-bdisc]');
    if (disc) {
      disc.style.backgroundImage = "url('" + disc.getAttribute('data-bdisc') + "')";
      disc.removeAttribute('data-bdisc');
    }
  }

  function fillCovers(host, force) {
    var slides = host.querySelectorAll('.dy-slide');
    if (!slides.length) return;
    var h = host.clientHeight || 1;
    var idx = Math.round((host.scrollTop || 0) / h);
    for (var i = 0; i < slides.length; i++) {
      if (!force && Math.abs(i - idx) > 1) continue;   // 当前条 + 上下各一条
      fillOneSlide(slides[i]);
    }
  }

  var dyPausedPid = '';
  /* 当前停在下滑看的这一条（按滚动位置算，不靠事件顺序） */
  function feedCurPid() {
    var feed = document.getElementById('dy-feed');
    if (!feed) return '';
    var h = feed.clientHeight || 1;
    var idx = Math.round((feed.scrollTop || 0) / h);
    var s = feed.children[idx];
    return s ? s.getAttribute('data-slide') : '';
  }
  function clearSlidePause() {
    var els = document.querySelectorAll('#dy-feed .dy-slide.paused');
    for (var i = 0; i < els.length; i++) els[i].classList.remove('paused');
    dyPausedPid = '';
  }
  function markSlidePaused() {
    clearSlidePause();
    var pid = feedCurPid();
    if (!pid) return;
    var el = document.querySelector('#dy-feed .dy-slide[data-slide="' + pid + '"]');
    if (el) el.classList.add('paused');
    dyPausedPid = pid;
  }
  /* 首页第一次点画面＝开始放声音；之后点＝暂停/继续（音乐停、中间出播放三角） */
  function toggleSlidePause(pid) {
    if (!dyBgmOn) {
      dyBgmOn = true;
      clearSlidePause();
      if (!startPostMusic(pid || feedCurPid())) markSlidePaused();
      return;
    }
    if (dyPausedPid === pid) {
      clearSlidePause();
      startPostMusic(pid);
      return;
    }
    stopPostMusic();
    markSlidePaused();
  }
  /* 滑到哪条就换哪条的音乐（只认停下来之后的那条，滑动中不来回切） */
  var bgmFollowT = null;
  function scheduleBgmFollow() {
    /* 手指一动、已经离开当前这条了：先把声音掐掉，别让上一条跟着滑走还在响 */
    if (dyBgmOn && dyPlaying) {
      var moving = feedCurPid();
      if (moving && moving !== dyNowPid) stopPostMusic();
    }
    if (bgmFollowT) clearTimeout(bgmFollowT);
    bgmFollowT = setTimeout(function () {
      bgmFollowT = null;
      if (!dyBgmOn) { markSlidePaused(); return; }
      var pid = feedCurPid();
      if (!pid) return;
      clearSlidePause();
      if (pid !== dyNowPid || !dyPlaying) startPostMusic(pid);
      warmBgmUrls();
    }, 150);
  }

  function initCoverFill(host) {
    if (host.__coverBound) { fillCovers(host, false); return; }
    host.__coverBound = true;
    var pend = false;
    host.addEventListener('scroll', function () {
      if (pend) return; pend = true;
      requestAnimationFrame(function () { pend = false; fillCovers(host, false); scheduleBgmFollow(); });
    }, { passive: true });
    fillCovers(host, false);
  }

  /* 让每条作品的页码跟着横滑走 */
  function bindSwipeNums() {
    var list = document.querySelectorAll('#dy-feed .dy-swipe');
    for (var i = 0; i < list.length; i++) {
      (function (sw) {
        if (sw.__swBound) return;
        sw.__swBound = true;
        sw.addEventListener('scroll', function () {
          if (sw.__swRaf) return;
          sw.__swRaf = requestAnimationFrame(function () {
            sw.__swRaf = 0;
            var n = sw.querySelectorAll('.dy-sw-img').length || 1;
            var idx = Math.round(sw.scrollLeft / (sw.clientWidth || 1)) + 1;
            var b = sw.querySelector('.dy-swnum b');
            if (b) b.textContent = String(Math.min(n, Math.max(1, idx)));
          });
        }, { passive: true });
      })(list[i]);
    }
  }

  /* ---------------- 首页流 ---------------- */
  function slideHtml(p, eager) {
    var a = accOf(p.acc);
    var liked = !!S.liked[p.id];
    var saved = !!S.saved[p.id];
    var followed = !!S.follow[a.id];
    var tagline = (p.tags || []).map(function (t) { return '<span class="dy-tag">#' + esc(t) + '</span>'; }).join(' ');
    return '' +
      '<section class="dy-slide" data-pid="' + p.id + '" data-slide="' + p.id + '">' +
        swipeHtml(p, eager) +
        '<div class="dy-slide-top"></div>' +
        '<div class="dy-meta">' +
          '<div class="dy-author">@' + esc(a.name) + ' <b class="dy-kind">图文</b> <small>· ' + esc(p.time) + '</small></div>' +
          '<div class="dy-text">' + esc(p.text) + ' ' + tagline + '</div>' +
          '<div class="dy-music" data-music-pid="' + p.id + '">' + musicInner(p) + '</div>' +
        '</div>' +
        '<aside class="dy-rail">' +
          '<div class="dy-avabox">' +
            '<div class="dy-avaimg' + avaCls(a) + '" data-open="' + a.id + '" style="' + avaStyle(a) + '"></div>' +
            (a.id === 'me' ? '' : '<button class="dy-plus' + (followed ? ' followed' : '') + '" data-follow="' + a.id + '">' + (followed ? '✓' : '+') + '</button>') +
          '</div>' +
          '<button class="dy-act' + (liked ? ' liked' : '') + '" data-like="' + p.id + '">' + I.heart + '<span>' + num(likeCount(p)) + '</span></button>' +
          '<button class="dy-act" data-open-cmt="' + p.id + '">' + I.cmt + '<span>' + num(p.cmts) + '</span></button>' +
          '<button class="dy-act' + (saved ? ' saved' : '') + '" data-save="' + p.id + '">' + I.star + '<span>' + num(p.saves + (saved ? 1 : 0)) + '</span></button>' +
          '<button class="dy-act" data-share="' + p.id + '">' + I.share + '<span>' + num(p.shares) + '</span></button>' +
          '<div class="dy-disc"' + (eager ? ' data-bg="' + picOf(p) + '" style="background-color:#1b1d24"' : ' data-bdisc="' + picOf(p) + '"') + '></div>' +
        '</aside>' +
        '<div class="dy-pause">' + I.play + '<span class="dy-pausetip">轻点播放</span></div>' +
        '<div class="dy-relsearch" data-se-tag="' + esc((p.tags && p.tags[0]) || '日常') + '">' + I.search + '<span>相关搜索 · #' + esc((p.tags && p.tags[0]) || '日常') + '</span><span class="dy-relgo">›</span></div>' +
      '</section>';
  }

  function feedBar() {
    var tabs = [['live', '直播'], ['nearby', '同城'], ['group', '团购'], ['follow', '关注'], ['mall', '商城'], ['rec', '推荐']];
    var html = '';
    for (var i = 0; i < tabs.length; i++) {
      html += '<button class="dy-tab' + (tabs[i][0] === 'rec' ? ' on' : '') + '" data-ftab="' + tabs[i][0] + '">' + tabs[i][1] + '</button>';
    }
    return html;
  }

  function bottomBar() {
    return '' +
      '<button class="dy-btab on" data-btab="home">首页</button>' +
      '<button class="dy-btab" data-btab="friend">朋友</button>' +
      '<button class="dy-badd" data-pub="open">+</button>' +
      '<button class="dy-btab" data-btab="msg">消息</button>' +
      '<button class="dy-btab" data-btab="me">我</button>';
  }

  function renderHome() {
    var feed = document.getElementById('dy-feed');
    if (!feed) return;
    var pub = S.posts.filter(function (p) { return p.privacy !== 'private'; });
    /* 内容没变就别再重建：每次打开音符都把 6 条作品的 HTML 重新灌一遍、再把封面图重新解码，
       在 iPhone 上就是「点进去先愣一秒」。这里按内容签名对比，一样就只刷新时间。 */
    var sig = pub.map(function (p) {
      return p.id + '|' + picOf(p) + '|' + likeCount(p) + '|' + (p.song ? p.song.id : '-') + '|' + ((p.imgs && p.imgs.length) || 0);
    }).join('~');
    if (feed.__dySig === sig && feed.querySelector('.dy-slide')) {
      if (!dyBgmOn) markSlidePaused();
      refreshTimes();
      return;
    }
    feed.__dySig = sig;
    var tabsEl = document.getElementById('dy-tabs');
    if (tabsEl) tabsEl.innerHTML = feedBar();
    var btm = document.getElementById('dy-bottom');
    if (btm) btm.innerHTML = bottomBar();
    feed.innerHTML = pub.map(function (p, i) { return slideHtml(p, i === 0); }).join('');
    bindSwipeNums();
    initCoverFill(feed);
    // 骨架撤掉：真内容已经在了
    var skel = document.getElementById('dy-skel');
    if (skel && skel.parentNode) skel.parentNode.removeChild(skel);
    // 还没点过播放：把播放键亮在当前这一条上，让她知道点一下就有声
    if (!dyBgmOn) markSlidePaused();
    // 先把前几条的音乐地址备好，免得点下去还要等
    if (window.requestIdleCallback) requestIdleCallback(warmBgmUrls, { timeout: 1200 });
    else setTimeout(warmBgmUrls, 600);
  }

  /* ---------------- 主页 ---------------- */
  function gridHtml(acc, tab) {
    if (tab === 'works') {
      var mine = S.posts.filter(function (p) { return p.acc === acc.id; });
      if (!mine.length) {
        return '<div class="dy-empty"><b>暂无公开作品</b></div>';
      }
      return '<div class="dy-grid">' + mine.map(function (p) {
        return '<button class="dy-cell" data-cell="' + p.id + '" data-bg="' + picOf(p) + '" style="background-color:#1b1d24">' +
          '<span class="dy-cellnum">' + I.play + num(likeCount(p)) + '</span>' +
          ((p.imgs && p.imgs.length > 1) ? '<span class="dy-cellmulti">' + p.imgs.length + '</span>' : '') + '</button>';
      }).join('') + '</div>';
    }
    if (tab === 'daily') {
      return '<div class="dy-empty"><b>日常在 24 小时内显示在头像圆环中</b>之后保存在这里</div>' +
        '<div class="dy-grid"><button class="dy-cell" data-toast="发布日常下一版开" style="background:#1f212b;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.45);font-size:22px">+</button></div>';
    }
    if (tab === 'foot') {
      var hist = (S.history || []).map(postOf).filter(Boolean);
      if (!hist.length) return '<div class="dy-empty"><b>还没有足迹</b>刷过的作品会出现在这里</div>';
      return '<div class="dy-grid">' + hist.map(function (p) {
        return '<button class="dy-cell" data-cell="' + p.id + '" data-bg="' + picOf(p) + '" style="background-color:#1b1d24">' +
          '<span class="dy-cellnum">' + I.play + num(likeCount(p)) + '</span>' +
          ((p.imgs && p.imgs.length > 1) ? '<span class="dy-cellmulti">' + p.imgs.length + '</span>' : '') + '</button>';
      }).join('') + '</div>';
    }
    if (tab === 'like') {
      var lk = Object.keys(S.liked || {});
      if (!lk.length) return '<div class="dy-empty"><b>还没有喜欢的作品</b>在推荐流里点一下红心就会出现在这里</div>';
      return '<div class="dy-grid">' + lk.map(postOf).filter(Boolean).map(function (p) {
        return '<button class="dy-cell" data-cell="' + p.id + '" data-bg="' + picOf(p) + '" style="background-color:#1b1d24">' +
          '<span class="dy-cellnum">' + I.play + num(likeCount(p)) + '</span>' +
          ((p.imgs && p.imgs.length > 1) ? '<span class="dy-cellmulti">' + p.imgs.length + '</span>' : '') + '</button>';
      }).join('') + '</div>';
    }
    if (tab === 'fav') {
      var sv = Object.keys(S.saved || {});
      if (!sv.length) return '<div class="dy-empty"><b>还没有收藏</b>点五角星就能存下来</div>';
      return '<div class="dy-grid">' + sv.map(postOf).filter(Boolean).map(function (p) {
        return '<button class="dy-cell" data-cell="' + p.id + '" data-bg="' + picOf(p) + '" style="background-color:#1b1d24">' +
          '<span class="dy-cellnum">' + I.play + num(likeCount(p)) + '</span>' +
          ((p.imgs && p.imgs.length > 1) ? '<span class="dy-cellmulti">' + p.imgs.length + '</span>' : '') + '</button>';
      }).join('') + '</div>';
    }
    /* 推荐 */
    var others = S.posts.filter(function (p) { return p.acc !== acc.id; }).slice(0, 6);
    return '<div class="dy-grid">' + others.map(function (p) {
      return '<button class="dy-cell" data-cell="' + p.id + '" data-bg="' + picOf(p) + '" style="background-color:#1b1d24">' +
        '<span class="dy-cellnum">' + I.play + num(likeCount(p)) + '</span>' +
          ((p.imgs && p.imgs.length > 1) ? '<span class="dy-cellmulti">' + p.imgs.length + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  /* 九宫格封面按需填充：只给滚进视口的格子下背景图，别一翻页就全下 */
  var gCells = [], gTick = 0;
  function gridPaint() {
    var vh = window.innerHeight || 800;
    for (var i = 0; i < gCells.length; i++) {
      var c = gCells[i];
      var bg = c.getAttribute('data-bg');
      if (!bg) continue;
      var r = c.getBoundingClientRect();
      if (r.bottom > -vh * 0.5 && r.top < vh * 1.5) {
        c.style.backgroundImage = "url('" + bg + "')";
        c.removeAttribute('data-bg');
      }
    }
  }
  function initGridFill() {
    var grid = document.getElementById('dy-grid');
    gCells = grid ? Array.prototype.slice.call(grid.querySelectorAll('.dy-cell[data-bg]')) : [];
    gridPaint();
  }
  function hookGridScroll() {
    if (hookGridScroll.done) return;
    hookGridScroll.done = true;
    document.addEventListener('scroll', function () {
      if (gTick) return;
      gTick = requestAnimationFrame(function () { gTick = 0; gridPaint(); });
    }, true);
  }

  function renderProfile(accId, tab, from) {
    var acc = accOf(accId || 'me');
    curAcc = acc.id;
    tab = tab || 'works';
    var host = document.getElementById('dy-profile');
    if (!host) return;

    var tabs = [['works', '作品'], ['daily', '日常'], ['rec', '推荐'], ['fav', '收藏'], ['like', '喜欢'], ['foot', '足迹']];
    var tabHtml = tabs.map(function (t) {
      return '<button class="dy-ptab' + (t[0] === tab ? ' on' : '') + '" data-ptab="' + t[0] + '">' + t[1] + '</button>';
    }).join('');

    var isMe = acc.id === 'me';
    var nameStr = String(acc.name || '');
    var bioHtml = acc.bio
      ? '<div class="dy-pbio">' + esc(acc.bio) + '</div>'
      : '<div class="dy-pbio empty">' + (isMe ? '点击添加介绍，让大家认识你' : '还没有填写介绍') + '</div>';

    var coverImg = picOf({ img: (acc.img != null ? acc.img : (hash(acc.id) % IMG.length)) });

    host.innerHTML = '' +
      '<div class="dy-pbar">' +
        (from === 'notis'
          ? '<button class="dy-back" data-prof-back="1">' + I.back + '</button>'
          : '<button class="dy-back" data-back="1">' + I.back + '</button>') +
        '<div class="dy-pname">' + esc(nameStr) + '</div>' +
        '<button class="dy-pico" data-toast="新访客下一版开">' + I.face + '</button>' +
        '<button class="dy-pico" data-open-search="1">' + I.search + '</button>' +
        '<button class="dy-pico" data-toast="更多设置下一版开">' + I.more + '</button>' +
      '</div>' +
      '<div class="dy-phead">' +
        '<div class="dy-pbg" style="background-image:url(\'' + coverImg + '\')"></div>' +
        '<div class="dy-pinner">' +
          '<div class="dy-pavaline">' +
            '<div class="dy-pavawrap">' +
              '<div class="dy-pava' + avaCls(acc) + '" style="' + avaStyle(acc) + '"></div>' +
              '<button class="dy-padd" data-pub="open" aria-label="发布">+</button>' +
            '</div>' +
            '<button class="dy-pmore" data-drawer="1" aria-label="更多">' + I.grid + '</button>' +
          '</div>' +
          '<div class="dy-pnick' + (nameStr.length > 11 ? ' long' : '') + '">' + esc(nameStr) + '</div>' +
          '<div class="dy-phandle">音符号：' + esc(acc.handle) + '</div>' +
          bioHtml +
          (isMe ? '<button class="dy-ptagadd" data-toast="添加标签下一版开">+ 添加标签</button>' : '') +
          '<div class="dy-stats">' +
            '<div class="dy-stat"><b>' + num(acc.likes) +
              '</b><span>获赞</span></div>' +
            '<div class="dy-stat"><b>' + num(acc.mutual || 0) + '</b><span>互关</span></div>' +
            '<div class="dy-stat"><b>' + num(acc.follows) + '</b><span>关注</span></div>' +
            '<div class="dy-stat"><b>' + num(acc.fans) + '</b><span>粉丝</span></div>' +
            (isMe
              ? '<button class="dy-edit" data-ed-open="1">编辑主页</button>'
              : '<button class="dy-edit' + (S.follow[acc.id] ? ' on' : '') + '" data-follow-acc="' + acc.id + '">' +
                  (S.follow[acc.id] ? '已关注' : '关注') + '</button>') +
          '</div>' +
          (isMe
            ? '<div class="dy-gcard" data-toast="创建群聊下一版开">' +
                '<div class="dy-gicon">' + I.cmt + '</div>' +
                '<div class="dy-gtxt"><b>群聊</b><span>创建群聊</span></div>' +
              '</div>'
            : '') +
          '<div class="dy-quick">' +
            '<button data-toast="我的订单下一版开">' + I.order + '<span>我的订单</span></button>' +
            '<button data-toast="观看历史下一版开">' + I.video + '<span>观看历史</span></button>' +
            '<button data-toast="我的钱包下一版开">' + I.wallet + '<span>我的钱包</span></button>' +
            '<button data-toast="常访问的人下一版开">' + I.face + '<span>常访问的人</span></button>' +
            '<button data-toast="全部功能下一版开">' + I.grid + '<span>全部功能</span></button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="dy-ptabs">' + tabHtml + '</div>' +
      '<div id="dy-grid">' + gridHtml(acc, tab) + '</div>';

    host.setAttribute('data-acc', acc.id);
    host.setAttribute('data-tab', tab);
    hookGridScroll();
    initGridFill();
  }

  /* ---------------- 消息 / 朋友 ---------------- */
  /* ---------------- 消息：入口卡 + 私信列表 ---------------- */
  function renderMsg() {
    var host = document.getElementById('dy-msg');
    if (!host) return;
    notiList();   /* 先补历史互动，粉丝数才对得上 */
    var r = accOf('role');
    var likeSum = 0, cmtSum = 0;
    for (var i = 0; i < S.posts.length; i++) {
      if (S.posts[i].acc !== 'me') continue;
      likeSum += likeCount(S.posts[i]); cmtSum += (S.posts[i].cmts || 0);
    }
    var ent = [
      { k: '粉丝', n: (accOf('me').fans || 0), ic: I.heart, t: 'follow' },
      { k: '赞', n: likeSum, ic: I.star, t: 'like' },
      { k: '@', n: 0, ic: I.cmt, t: 'at' },
      { k: '评论', n: cmtSum, ic: I.cmt, t: 'cmt' }
    ];
    var entHtml = ent.map(function (e) {
      var u = notiUnread(e.t);
      return '<div class="dy-ent" data-notis="' + e.t + '">' +
        '<i>' + e.ic + '</i><b>' + num(e.n) + '</b><span>' + e.k + '</span>' +
        (u ? '<em class="dy-enti">' + (u > 99 ? '99+' : u) + '</em>' : '') + '</div>';
    }).join('');
    var im = imList();
    var rows = im.map(function (c) {
      var a = c.acc ? accOf(c.acc) : null;
      var ava = a ? ('<div class="dy-cro-ava' + avaCls(a) + '" style="' + avaStyle(a) + '"></div>')
                  : '<div class="dy-cro-ava dy-ava-ph"></div>';
      var last = c.msgs.length ? c.msgs[c.msgs.length - 1] : null;
      var prev = last ? ((last.from === 'me' ? '我：' : '') + last.text) : '';
      return '<div class="dy-crow" data-im="' + c.id + '">' + ava +
        '<div class="dy-cro-main"><b>' + esc(c.name) + '</b><span>' + esc(prev) + '</span></div>' +
        '<div class="dy-cro-side"><time>' + esc(c.last || '') + '</time>' +
          (c.unread ? '<i>' + c.unread + '</i>' : '') + '</div>' +
      '</div>';
    }).join('');
    host.innerHTML =
      '<div class="dy-pbar"><button class="dy-back" data-back="1">' + I.back + '</button><div class="dy-pname">消息</div></div>' +
      '<div class="dy-ents">' + entHtml + '</div>' +
      '<div class="dy-chatsec"><div class="dy-secname">私信</div>' + (rows || '<div class="dy-empty" style="padding-top:20px"><b>还没有私信</b>别人发来的消息会出现在这里</div>') + '</div>';
  }

  /* ---------------- 互动消息：谁赞了 / 评论了 / @ / 关注了你 ---------------- */
  var NOTI_TABS = [
    { k: 'like', name: '赞' },
    { k: 'cmt', name: '评论' },
    { k: 'at', name: '@' },
    { k: 'follow', name: '关注' }
  ];
  var NOTI_SAY = [
    '这张好有生活感，是几点拍的',
    '看到这条我停了一下',
    '配乐选得刚好',
    '这个角度我也想试试',
    '字里行间都软下来了',
    '晚上看到这条，心里安静了一点',
    '你这构图有点东西',
    '看完也想去走走',
    '下次拍那棵歪着的树吧',
    '这张能当壁纸了'
  ];
  var NOTI_AT = ['@你 这句话我也记着了', '@你 想问下这是几点拍的', '@你 下次一起走好吗', '@你 这个我也遇到过'];
  var notiTab = 'like';

  function notiList() {
    if (!S.notis) S.notis = seedNotis(S);
    /* 补过历史互动之后，粉丝数至少等于关注你的人数（只同步一次） */
    if (!S.notiFansSynced) {
      var meA = accOf('me'), seen = {}, cnt = 0;
      for (var i = 0; i < S.notis.length; i++) {
        var n = S.notis[i];
        if (n.type === 'follow' && n.from && !seen[n.from]) { seen[n.from] = 1; cnt++; }
      }
      if (cnt > (meA.fans || 0)) meA.fans = cnt;
      S.notiFansSynced = 1;
      save();
    }
    return S.notis;
  }

  function myPosts() {
    return (S.posts || []).filter(function (p) { return p.acc === 'me'; });
  }

  /* 旧存档第一次进来补一批历史互动：新号被关注，发过作品就再带点赞和评论 */
  function seedNotis(o) {
    var t0 = Date.now();
    var list = [];
    var mine = (o.posts || []).filter(function (p) { return p.acc === 'me'; });
    var who = ['role', 'a1', 'a2', 'a5', 'a3'];
    var hrs = [3, 9, 26, 52, 78];
    who.forEach(function (id, i) {
      var at = t0 - hrs[i] * 3600000;
      if (i < 3 || !mine.length) {
        list.push({ id: 'n' + hrs[i], type: 'follow', from: id, pid: '', txt: '', at: at });
      } else {
        var p = mine[i % mine.length];
        var cm = i % 2 === 0;
        list.push({
          id: 'n' + hrs[i], type: cm ? 'cmt' : 'like', from: id, pid: p.id,
          txt: cm ? NOTI_SAY[i % NOTI_SAY.length] : '', at: at
        });
      }
    });
    return list;
  }

  function rndOf(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function pushNoti(type, from, pid, txt) {
    var list = notiList();
    if (type === 'follow') {
      var meA = accOf('me');
      meA.fans = (meA.fans || 0) + 1;
    }
    list.unshift({
      id: 'n' + Date.now().toString(36) + Math.floor(Math.random() * 100),
      type: type, from: from, pid: pid || '', txt: txt || '', at: Date.now()
    });
    if (list.length > 80) S.notis = list.slice(0, 80);
    save();
  }

  function notiFrom() {
    return rndOf(['role', 'a1', 'a2', 'a5', 'a3', 'a4']);
  }

  /* 我发了作品：有人来赞 / 评论 / 关注 */
  function reactToPost(pid, k) {
    if (!pid) return;
    var n = k || (2 + Math.floor(Math.random() * 3));
    var kinds = ['like', 'like', 'cmt', 'like', 'follow', 'at'];
    for (var i = 0; i < n; i++) {
      var t = kinds[Math.floor(Math.random() * kinds.length)];
      var from = notiFrom();
      /* 同一个人对同一条作品不重复同一个动作，别出现两条一模一样的通知 */
      if ((S.notis || []).some(function (x) { return x.from === from && x.pid === pid && x.type === t; })) continue;
      if (t === 'follow' && (S.notis || []).some(function (x) { return x.type === 'follow' && x.from === from; })) t = 'like';
      pushNoti(t, from, pid, t === 'cmt' ? rndOf(NOTI_SAY) : (t === 'at' ? rndOf(NOTI_AT) : ''));
    }
  }

  function notiUnread(type) {
    var list = notiList();
    var read = S.notiRead || 0;
    var c = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].at > read && (!type || list[i].type === type)) c++;
    }
    return c;
  }

  function notiBadge(type) {
    if (type === 'like') return '<em class="no-badge">' + I.heart + '</em>';
    if (type === 'cmt') return '<em class="no-badge cm">' + I.cmt + '</em>';
    if (type === 'at') return '<em class="no-badge tx">@</em>';
    return '<em class="no-badge tx">＋</em>';
  }

  function notiRowHtml(n) {
    var a = n.from ? accOf(n.from) : null;
    var ava = '<div class="no-ava dy-ava-ph"></div>';
    if (a) ava = '<div class="no-ava' + avaCls(a) + '" style="' + avaStyle(a) + '"></div>';
    var nm = a ? esc(a.name) : '有人';
    var act = n.type === 'like' ? '<b>' + nm + '</b> 赞了你的作品'
      : n.type === 'cmt' ? '<b>' + nm + '</b> 评论了你：'
        : n.type === 'at' ? '<b>' + nm + '</b> 在评论里 @ 了你'
          : '<b>' + nm + '</b> 关注了你';
    var p = n.pid ? postOf(n.pid) : null;
    var thumb = p ? '<div class="no-thumb" style="background-image:url(\'' + picUri(p.img) + '\')"></div>' : '';
    return '<div class="no-row" data-noti-row="1" data-noti-pid="' + esc(n.pid || '') + '" data-noti-from="' + esc(n.from || '') + '">' +
      '<div class="no-avawrap">' + ava + notiBadge(n.type) + '</div>' +
      '<div class="no-main"><div class="no-act">' + act + '</div>' +
        (n.txt ? '<div class="no-sub">' + esc(n.txt) + '</div>' : '') +
        '<time>' + ago(n.at) + '</time></div>' +
      thumb + '</div>';
  }

  function renderNotis() {
    var host = document.getElementById('dy-notis');
    if (!host) return;
    var list = notiList().filter(function (n) { return n.type === notiTab; });
    var tabs = NOTI_TABS.map(function (t) {
      return '<button class="no-tab' + (t.k === notiTab ? ' on' : '') + '" data-noti-tab="' + t.k + '">' + t.name + '</button>';
    }).join('');
    var tips = {
      like: ['还没有人赞你的作品', '发一条作品，赞会出现在这里'],
      cmt: ['还没有评论', '别人在你作品下说的话会出现在这里'],
      at: ['还没有人 @ 你', '评论里提到你，会出现在这里'],
      follow: ['还没有新粉丝', '有人关注你之后会出现在这里']
    };
    var tp = tips[notiTab] || tips.like;
    host.innerHTML =
      '<div class="dy-pbar"><button class="dy-back" data-noti-back="1">' + I.back + '</button><div class="dy-pname">互动消息</div></div>' +
      '<div class="no-tabs">' + tabs + '</div>' +
      '<div class="no-list">' + (list.length ? list.map(notiRowHtml).join('')
        : '<div class="dy-empty" style="padding-top:56px"><b>' + tp[0] + '</b>' + tp[1] + '</div>') + '</div>';
  }

  function openNotis(tab) {
    if (tab) notiTab = tab;
    var before = notiUnread('');
    renderNotis();
    switchView('notis');
    S.notiRead = Date.now();
    save();
    renderMsg();
    if (before > 0) toast('互动消息 · ' + before + ' 条新的');
  }

  /* ---------------- 编辑主页：改头像 / 名字 / 简介 ---------------- */
  var edName = '', edBio = '', edAva = '', edAvaPos = '50% 50%';
  var AVA_SET = [
    'assets/douyin/1.jpg', 'assets/douyin/2.jpg', 'assets/douyin/3.jpg',
    'assets/douyin/4.jpg', 'assets/douyin/5.jpg', 'assets/douyin/6.jpg'
  ];

  function openEdit() {
    var me = accOf('me');
    if (!me) return;
    edName = me.name || '';
    edBio = me.bio || '';
    edAva = me.avatar || '';
    edAvaPos = me.avPos || '50% 50%';
    renderEdit();
    switchView('edit');
  }

  function renderEdit() {
    var host = document.getElementById('dy-edit');
    var me = accOf('me');
    if (!host || !me) return;
    var box = edAva
      ? '<div class="ed-ava" style="background-image:url(\'' + edAva + '\');background-position:' + edAvaPos + '"></div>'
      : '<div class="ed-ava ph"></div>';
    host.innerHTML =
      '<div class="ed-bar">' +
        '<button class="ed-cancel" data-ed-cancel="1">取消</button>' +
        '<span>编辑资料</span>' +
        '<button class="ed-save" data-ed-save="1">保存</button>' +
      '</div>' +
      '<div class="ed-body">' +
        '<button class="ed-avabtn" data-ed-ava="1" aria-label="换头像">' + box + '<i class="ed-cam">＋</i></button>' +
        '<div class="ed-card">' +
          '<div class="ed-row"><span>名字</span>' +
            '<input id="ed-name" class="ed-in" maxlength="20" value="' + esc(edName) + '" placeholder="起一个名字"></div>' +
          '<div class="ed-count"><em id="ed-ncount">' + edName.length + '</em>/20</div>' +
        '</div>' +
        '<div class="ed-card">' +
          '<div class="ed-row ed-top"><span>简介</span>' +
            '<textarea id="ed-bio" class="ed-area" maxlength="60" rows="3" placeholder="写一句介绍">' + esc(edBio) + '</textarea></div>' +
          '<div class="ed-count"><em id="ed-bcount">' + edBio.length + '</em>/60</div>' +
        '</div>' +
        '<div class="ed-card">' +
          '<div class="ed-row"><span>音符号</span><em class="ed-ro">' + esc(me.handle) + '</em></div>' +
        '</div>' +
        '<button class="ed-sync" data-ed-sync="1"><i>↺</i><span>名字跟随小手机昵称</span><em>' + esc(meName()) + '</em></button>' +
        '<div class="ed-tip">改的是音符这边的名字和简介，手机里别的 App 不动；改过之后不会再被小手机昵称顶掉。想回到跟随状态，点上面的「名字跟随小手机昵称」。</div>' +
      '</div>';
  }

  function renderAvaPick() {
    var host = document.getElementById('dy-ava');
    if (!host) return;
    var tiles = AVA_SET.map(function (u) {
      return '<button class="ap-tile' + (edAva === u ? ' on' : '') + '" data-ap-pick="' + u + '" style="background-image:url(\'' + u + '\')"></button>';
    }).join('');
    host.innerHTML =
      '<div class="ap-mask" data-ap-close="1"></div>' +
      '<div class="ap-sheet">' +
        '<div class="ap-head"><span>换头像</span><button class="ap-x" data-ap-close="1" aria-label="关闭">✕</button></div>' +
        '<div class="ap-tiles">' + tiles + '</div>' +
        '<button class="ap-up" data-ap-up="1">从相册选一张</button>' +
      '</div>';
  }

  function openAvaPick() {
    renderAvaPick();
    var h = document.getElementById('dy-ava');
    if (h) h.classList.add('on');
  }

  function closeAvaPick() {
    var h = document.getElementById('dy-ava');
    if (h) { h.classList.remove('on'); h.innerHTML = ''; }
  }

  function pickAva(u) {
    if (!u) return;
    edAva = u;
    edAvaPos = '50% 50%';
    closeAvaPick();
    renderEdit();
    toast('头像换好了，点保存才生效');
  }

  function cancelEdit() {
    closeAvaPick();
    switchView('profile');
  }

  function saveEdit() {
    var me = accOf('me');
    if (!me) return;
    var nEl = document.getElementById('ed-name');
    var bEl = document.getElementById('ed-bio');
    var nm = nEl ? String(nEl.value || '').trim() : edName;
    var bio = bEl ? String(bEl.value || '').trim() : edBio;
    if (!nm) { toast('名字不能空着'); if (nEl) nEl.focus(); return; }
    me.name = nm.slice(0, 20);
    me.bio = bio.slice(0, 60);
    me.customName = true;   /* 改过就锁住，下次打开不会被小手机昵称顶掉 */
    if (edAva) { me.avatar = edAva; me.avPos = edAvaPos; me.customAva = true; }
    save();
    closeAvaPick();
    renderProfile('me', 'works');
    switchView('profile');
    toast('资料改好了');
  }

  /* 放弃自定义，回到跟随小手机昵称 */
  function syncMeName() {
    var me = accOf('me');
    if (!me) return;
    var g = meName();
    if (!g) { toast('小手机那边还没设昵称'); return; }
    me.name = g;
    me.customName = false;
    save();
    renderEdit();
    renderProfile('me', 'works');
    toast('名字已跟随小手机昵称：' + g);
  }

  /* ---------------- 分享面板：复制链接 / 发给角色 ---------------- */
  var shPid = '';
  var SH_REPLY = [
    '看到了，这张我也存下来了',
    '这条我也想走一趟',
    '等我下班去同一条路',
    '这个配乐有点好听',
    '你怎么总能拍到这种光',
    '下次一起走吧，别一个人去',
    '光挺好的，就是看着有点想出门'
  ];

  function shareTargets() {
    var list = [{ id: 'role', acc: accOf('role') }];
    (S.accounts || []).forEach(function (a) {
      if (a.id === 'me' || a.id === 'role') return;
      list.push({ id: a.id, acc: a });
    });
    return list.slice(0, 6);
  }

  function shareLink(pid) {
    return 'https://momo-phone.pages.dev/phone?dy=' + encodeURIComponent(pid);
  }

  function shareMsgText(p) {
    var a = accOf(p.acc);
    var txt = String(p.text || '').replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim();
    if (txt.length > 24) txt = txt.slice(0, 24) + '…';
    return '分享了一条作品：@' + a.name + (txt ? '「' + txt + '」' : '') + ' ' + shareLink(p.id);
  }

  function renderShare() {
    var host = document.getElementById('dy-share');
    var p = postOf(shPid);
    if (!host || !p) return;
    var frs = shareTargets().map(function (t) {
      var a = t.acc;
      return '<button class="sh-fr" data-sh-send="' + esc(t.id) + '">' +
        '<div class="sh-ava' + avaCls(a) + '" style="' + avaStyle(a) + '"></div>' +
        '<span>' + esc(a.name || '好友') + '</span></button>';
    }).join('');
    host.innerHTML =
      '<div class="sh-mask" data-sh-close="1"></div>' +
      '<div class="sh-sheet">' +
        '<div class="sh-head"><span>分享到</span><button class="sh-x" data-sh-close="1" aria-label="关闭">✕</button></div>' +
        '<div class="sh-friends">' + frs + '</div>' +
        '<div class="sh-acts">' +
          '<button class="sh-act" data-sh-copy="1"><i>' + I.share + '</i><span>复制链接</span></button>' +
          '<button class="sh-act" data-sh-save="1"><i>' + I.star + '</i><span>保存图片</span></button>' +
          '<button class="sh-act" data-sh-no="1"><i>' + I.menu + '</i><span>不感兴趣</span></button>' +
        '</div>' +
        '<div class="sh-cancel" data-sh-close="1">取消</div>' +
      '</div>';
  }

  function openShare(pid) {
    if (!postOf(pid)) return;
    shPid = pid;
    renderShare();
    var host = document.getElementById('dy-share');
    if (host) host.classList.add('on');
  }

  function closeShare() {
    var host = document.getElementById('dy-share');
    if (host) { host.classList.remove('on'); host.innerHTML = ''; }
  }

  function fallbackCopy(str) {
    try {
      var ta = document.createElement('textarea');
      ta.value = str;
      ta.style.position = 'fixed';
      ta.style.top = '-999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyText(str, cb) {
    var done = function (ok) { if (cb) cb(ok); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(str).then(function () { done(true); }, function () { done(fallbackCopy(str)); });
        return;
      }
    } catch (e) {}
    done(fallbackCopy(str));
  }

  /* 私信里没有这个人就先建一个会话 */
  function imEnsure(accId) {
    var list = imList();
    for (var i = 0; i < list.length; i++) if (list[i].acc === accId) return list[i];
    var a = accOf(accId);
    var c = {
      id: 'im-' + accId, acc: accId, name: (a && a.name) || '好友',
      avatar: (a && a.avatar) || '', last: nowHM(), unread: 0, msgs: []
    };
    list.unshift(c);
    return c;
  }

  function shareTo(accId) {
    var p = postOf(shPid);
    if (!p) return;
    var c = imEnsure(accId);
    c.msgs.push({ from: 'me', t: nowHM(), text: shareMsgText(p) });
    c.last = nowHM();
    p.shares = (p.shares || 0) + 1;
    save();
    closeShare();
    toast('已发给 ' + c.name);
    setTimeout(function () {
      c.msgs.push({ from: 'ta', t: nowHM(), text: rndOf(SH_REPLY) });
      c.last = nowHM();
      save();
      if (curView === 'im' && imPid === c.id) { renderIM(c.id); scrollIMBottom(); }
      renderMsg();
    }, 1300);
  }

  /* ---------------- 私信会话 ---------------- */
  var REPLY_POOL = [
    { k: ['教程', '怎么做', '做法', '步骤'], t: '火小一点就行，我一会儿把步骤写给你' },
    { k: ['哪', '哪里', '什么地方'], t: '就在我家附近那条路上，傍晚去最好' },
    { k: ['在吗', '你好', '在不在'], t: '在的，刚剪完一段片子' },
    { k: ['谢谢', '谢了'], t: '不用谢，随手的事' },
    { k: ['汤', '锅', '吃', '饭', '饿'], t: '还有，给你留着，来的话提前跟我说一声' },
    { k: ['几点', '什么时候', '时间'], t: '七点以后都在，你到了喊我' }
  ];
  var REPLY_FALLBACK = ['嗯嗯，我也是这么想的', '刚看到，回你一下', '这个我也没想到', '晚上再说，我先忙一会儿', '你也是这样吗', '好，那我记着了'];

  function nowHM() {
    var d = new Date();
    var hh = d.getHours(), mm = d.getMinutes();
    return (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
  }

  function seedIM() {
    var r = accOf('role');
    return [
      {
        id: 'im-role', acc: r.id, name: r.name, avatar: r.avatar || '', last: '昨天', unread: 2,
        msgs: [
          { from: 'ta', t: '昨天 21:38', text: '你那个号是不是换头像了，我差点没认出来' },
          { from: 'me', t: '昨天 21:39', text: '换了，你居然能认出来' },
          { from: 'ta', t: '昨天 21:41', text: '当然，走路那个姿势一眼就知道是你' }
        ]
      },
      {
        id: 'im-fan1', acc: '', name: '小满在散步', avatar: '', last: '昨天', unread: 0,
        msgs: [
          { from: 'ta', t: '昨天 18:12', text: '你那锅汤怎么做的，我照着做糊底了' },
          { from: 'me', t: '昨天 18:40', text: '火小一点，水别一次加太多' },
          { from: 'ta', t: '昨天 18:41', text: '学到了，下次试试' }
        ]
      },
      {
        id: 'im-fan2', acc: '', name: '周末不加班', avatar: '', last: '3天前', unread: 0,
        msgs: [
          { from: 'ta', t: '12月24日 22:05', text: '图三是在哪里拍的，想去看看' }
        ]
      }
    ];
  }

  function imList() {
    if (!S.im) S.im = seedIM();
    return S.im;
  }

  function imOf(id) {
    var list = imList();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function pickReply(txt, c) {
    for (var i = 0; i < REPLY_POOL.length; i++) {
      for (var j = 0; j < REPLY_POOL[i].k.length; j++) {
        if (txt.indexOf(REPLY_POOL[i].k[j]) >= 0) return REPLY_POOL[i].t;
      }
    }
    return REPLY_FALLBACK[Math.floor(Math.random() * REPLY_FALLBACK.length)];
  }

  var imPid = '';

  function renderIM(id) {
    var host = document.getElementById('dy-im');
    var c = imOf(id);
    if (!host || !c) return;
    imPid = id;
    if (c.unread) { c.unread = 0; save(); }
    var a = c.acc ? accOf(c.acc) : null;
    var ava = a ? ('<div class="im-ava' + avaCls(a) + '" style="' + avaStyle(a) + '"></div>')
                : '<div class="im-ava dy-ava-ph"></div>';
    var rows = c.msgs.map(function (m) {
      var me = m.from === 'me';
      return '<div class="im-row' + (me ? ' me' : '') + '">' +
        (me ? '' : ava) +
        '<div class="im-col">' +
          '<div class="im-bubble">' + esc(m.text) + '</div>' +
          (m.t ? '<time>' + esc(m.t) + '</time>' : '') +
        '</div>' +
      '</div>';
    }).join('');
    host.innerHTML =
      '<div class="dy-pbar"><button class="dy-back" data-im-close="1">' + I.back + '</button>' +
        '<div class="dy-pname">' + esc(c.name) + '</div>' +
        '<button class="dy-pico" data-im-more="1">' + I.more + '</button></div>' +
      '<div class="im-list" id="im-list">' + (rows || '<div class="dy-empty" style="padding-top:40px">还没有消息，说句话吧</div>') + '</div>' +
      '<div class="im-bar">' +
        '<input id="im-input" class="im-input" maxlength="80" placeholder="发消息…">' +
        '<button class="im-send" data-im-send="1">发送</button>' +
      '</div>';
    scrollIMBottom();
  }

  function scrollIMBottom() {
    var l = document.getElementById('im-list');
    if (l) l.scrollTop = l.scrollHeight;
  }

  function openIM(id) {
    if (!imOf(id)) return;
    renderIM(id);
    switchView('im');
    scrollIMBottom();
  }

  function closeIM() {
    var host = document.getElementById('dy-im');
    if (host) host.innerHTML = '';
    switchView('msg');
    renderMsg();
  }

  function sendIM() {
    var inp = document.getElementById('im-input');
    var c = imOf(imPid);
    if (!inp || !c) return;
    var txt = String(inp.value || '').trim();
    if (!txt) return;
    c.msgs.push({ from: 'me', t: nowHM(), text: txt });
    c.last = nowHM();
    save();
    renderIM(imPid);
    var reply = pickReply(txt, c);
    setTimeout(function () {
      c.msgs.push({ from: 'ta', t: nowHM(), text: reply });
      c.last = nowHM();
      save();
      if (curView === 'im' && imPid === c.id) { renderIM(c.id); scrollIMBottom(); }
    }, 1200);
  }

  /* 外部（接模型时）往某个会话塞一条对方的回话 */
  function pushIM(sid, text) {
    var c = imOf(sid);
    if (!c || !text) return false;
    c.msgs.push({ from: 'ta', t: nowHM(), text: String(text) });
    c.last = nowHM();
    save();
    if (curView === 'im' && imPid === sid) { renderIM(sid); scrollIMBottom(); }
    return true;
  }

  function renderFriend() {
    var host = document.getElementById('dy-friend');
    if (!host) return;
    var list = (S.posts || []).filter(function (p) {
      if (p.acc === 'me') return false;
      var a = accOf(p.acc);
      return !!(a && (a.isRole || a.mutual || S.follow[a.id]));
    });
    var body = list.length
      ? '<div class="fr-list">' + list.map(friendCard).join('') + '</div>'
      : '<div class="dy-empty" style="padding-top:120px"><b>关注的角色发布作品后，会显示在这里</b>' +
        '在推荐流里点右侧头像的「+」，就关注上了</div>';
    host.innerHTML = '<div class="dy-pbar"><button class="dy-back" data-back="1">' + I.back + '</button>' +
      '<div class="dy-pname">朋友</div></div>' + body;
  }

  /* ---------------- 发布页 ---------------- */
  var pubMode = 'pick';      /* pick 选照片 / edit 编辑发布 */
  var pubImgs = [];          /* 已选的图，最多 PUB_MAX 张（本地素材路径 或 dataURL） */
  var pubIdx = 0;            /* 正在预览第几张 */
  var pubCover = 0;          /* 封面是第几张 */
  var pubSel = {};           /* 选照片页的选中状态：路径 -> 序号 */
  var PUB_MAX = 9;
  var pubDraft = '';         /* 文案草稿 */
  var pubTab = 'works';      /* 作品 / 日常 */
  var pubPrivacy = 'public'; /* public 公开 / private 仅自己 */
  var pubChip = '';          /* '' 关 / hash 话题 / at 角色 */

  var TAG_SUG = ['城市散步', '夜里散步', '一人食', '下班路上', '日常', '随手拍'];

  /* 发布页 v2 的行图标（stroke 用白色，浅色主题靠 CSS invert） */
  var P2 = {
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7"><rect x="3" y="4.6" width="18" height="14.8" rx="2.4"/><circle cx="8.6" cy="10" r="1.6"/><path d="M4.4 17.8l4.8-4.6 3.4 3.2 3.2-2.8 3.8 3.6"/></svg>',
    ai: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7"><path d="M5 19l9.6-9.6"/><path d="M4.2 4.4l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4L-.4 9.2z" transform="translate(1.6 0)"/><path d="M17.6 12.4l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7"><rect x="4.6" y="10.4" width="14.8" height="9.6" rx="2.6"/><path d="M8 10.4V8.2a4 4 0 0 1 8 0v2.2"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 5.6L15.8 12 9.4 18.4"/></svg>'
  };

  function loadMedia() {
    try { MEDIA = JSON.parse(localStorage.getItem(MEDIA_KEY) || '{}') || {}; } catch (e) { MEDIA = {}; }
  }
  function saveMedia() {
    try { localStorage.setItem(MEDIA_KEY, JSON.stringify(MEDIA)); }
    catch (e) { toast('相册存满了，删几条旧作品再试'); return false; }
    return true;
  }
  function stashMedia(dataUrl) {
    var k = 'u' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10);
    MEDIA[k] = dataUrl;
    saveMedia();
    return 'm:' + k;
  }

  /* 手机相册的照片动辄 3–4MB，直接塞 localStorage 会满。
     压到 720 宽 / q0.78 再存，一张约 100–150KB */
  function shrink(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth || 720, h = img.naturalHeight || 1280;
        var r = Math.min(720 / w, 1600 / h, 1);
        var cw = Math.max(1, Math.round(w * r)), ch = Math.max(1, Math.round(h * r));
        var cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        try {
          var ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, cw, ch);
          cb(cv.toDataURL('image/jpeg', 0.78), cw, ch);
        } catch (e) { cb('', 0, 0); }
      };
      img.onerror = function () { cb('', 0, 0); };
      img.src = fr.result;
    };
    fr.onerror = function () { cb('', 0, 0); };
    fr.readAsDataURL(file);
  }

  function openPub() {
    pubMode = 'edit';   /* 直接进发布编辑页，右侧那张卡负责去选图 */
    pubTab = 'works';
    pubPrivacy = 'public';
    pubChip = '';
    pubImgs = [];
    pubIdx = 0;
    pubCover = 0;
    pubSel = {};
    pubDraft = '';
    pubSong = null;   /* 每次新发布都从无音乐开始，别把上一首带进来 */
    pubMvState = 'idle';
    pubMvKey = '';
    switchView('pub');
    renderPub();
  }
  function closePub() {
    switchView('home');
  }

  function selCount() { return Object.keys(pubSel).length; }

  /* 描述里追加一段文字，同时把草稿存起来 */
  function pubAppend(txt) {
    var ta = document.getElementById('dy-desc');
    var base = (ta ? ta.value : pubDraft) || '';
    base = base.replace(/\s+$/, '');
    pubDraft = (base ? base + ' ' : '') + txt + ' ';
    if (ta) { ta.value = pubDraft; }
    renderPub();
    var n = document.getElementById('dy-desc');
    if (n) { n.focus(); n.selectionStart = n.selectionEnd = n.value.length; }
  }

  /* 选照片页：点一下选中、再点取消，最多 9 张 */
  function toggleSel(src) {
    if (pubSel[src]) { delete pubSel[src]; renderPub(); return; }
    if (selCount() >= PUB_MAX) { toast('一次最多 ' + PUB_MAX + ' 张'); return; }
    pubSel[src] = selCount() + 1;
    renderPub();
  }

  /* 选中顺序就是作品里的顺序 */
  function goEdit() {
    var arr = Object.keys(pubSel).map(function (k) { return { s: k, n: pubSel[k] }; })
      .sort(function (a, b) { return a.n - b.n; })
      .map(function (o) { return o.s; });
    if (!arr.length) { toast('先选一张'); return; }
    pubImgs = arr;
    pubIdx = 0;
    pubCover = 0;
    pubMode = 'edit';
    renderPub();
  }

  /* 相册里再加一张进来 */
  function addImg(url) {
    if (!url) return;
    if (pubImgs.length >= PUB_MAX) { toast('一次最多 ' + PUB_MAX + ' 张'); return; }
    pubImgs.push(url);
    pubIdx = pubImgs.length - 1;
    if (pubImgs.length === 1) pubCover = 0;
    pubMode = 'edit';
    renderPub();
  }

  function setCover() {
    if (!pubImgs.length) return;
    pubCover = pubIdx;
    renderPub();
    toast('封面换好了');
  }

  function delImg(idx) {
    if (pubImgs.length <= 1) { toast('至少留一张'); return; }
    var i = parseInt(idx, 10);
    if (!(i >= 0)) i = pubIdx;
    if (i >= pubImgs.length) i = pubIdx;
    pubImgs.splice(i, 1);
    if (pubCover > i) pubCover--;
    if (pubCover >= pubImgs.length) pubCover = pubImgs.length - 1;
    if (pubIdx > i) pubIdx--;
    if (pubIdx >= pubImgs.length) pubIdx = pubImgs.length - 1;
    renderPub();
  }

  function addTag(t) {
    var ta = document.getElementById('dy-desc');
    var cur = ta ? ta.value : pubDraft;
    var tag = '#' + t;
    if (cur.indexOf(tag) >= 0) { toast('这个话题已经加了'); return; }
    cur = (cur.replace(/\s+$/, '') + ' ' + tag).trim();
    pubDraft = cur;
    if (ta) { ta.value = cur; ta.focus(); }
  }

  function publishNow() {
    if (!pubImgs.length) { toast('先选一张照片'); return; }
    var ta = document.getElementById('dy-desc');
    var raw = (ta ? ta.value : pubDraft) || '';
    raw = raw.trim();
    if (!raw) { toast('写一句吧，不用长'); return; }

    var tags = [], m;
    var re = /#([^\s#]+)/g;
    while ((m = re.exec(raw))) { var tg = m[1].trim(); if (tg && tags.indexOf(tg) < 0) tags.push(tg); }
    var clean = raw.replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim();

    /* 上传的 dataURL 统一进图池换成 m: 引用，本地素材保持路径 */
    var imgs = [];
    for (var ii = 0; ii < pubImgs.length; ii++) {
      var src = pubImgs[ii];
      if (src.indexOf('data:') === 0) imgs.push(stashMedia(src));
      else imgs.push(src);
    }
    var cover = imgs[pubCover] || imgs[0];

    var id = 'p' + Date.now().toString(36);
    var me = accOf('me');
    S.posts.unshift({
      id: id, acc: 'me', img: cover, imgs: imgs, coverIdx: pubCover,
      text: clean || raw, tags: tags,
      likes: 0, cmts: 0, saves: 0, shares: 0, privacy: pubPrivacy,
      time: '刚刚',
      music: pubSong ? (pubSong.name + ' - ' + pubSong.artist) : ('原声 - ' + me.name),
      song: pubSong ? { id: pubSong.id, name: pubSong.name, artist: pubSong.artist, cover: pubSong.cover || '', start: pubSong.start || 0, end: pubSong.end || 0, dur: pubSong.dur || 0 } : null
    });
    save();
    reactToPost(id, 2 + Math.floor(Math.random() * 3));

    /* 隐私在下面会被重置成 public，先记下来，决定发完跳哪儿 */
    var wasPrivate = pubPrivacy === 'private';
    pubImgs = []; pubIdx = 0; pubCover = 0; pubSel = {}; pubDraft = ''; pubSong = null; pubChip = ''; pubPrivacy = 'public';
    renderHome();
    renderProfile('me', 'works');
    if (wasPrivate) {
      /* 仅自己：公开流里本来就不会出现，说清楚，别让人以为没发出去 */
      toast('已发布 · 仅自己可见，首页流里不出现');
      switchView('profile');
    } else {
      /* 公开：发完直接落到首页第一条，看得见才算发成功 */
      toast('已发布 · 首页第一条就是它');
      switchView('home');
      var fdNew = document.getElementById('dy-feed');
      if (fdNew) fdNew.scrollTop = 0;
    }
  }

  function renderPub() {
    var host = document.getElementById('dy-pub');
    if (!host) return;

    if (pubMode === 'pick') {
      var cnt = selCount();
      var lib = IMG.map(function (src) {
        var n = pubSel[src];
        return '<button class="pub-tile' + (n ? ' on' : '') + '" data-pub-sel="' + src + '" style="background-image:url(\'' + src + '\')">' +
          (n ? '<b class="pub-num">' + n + '</b>' : '') + '</button>';
      }).join('');
      host.innerHTML = '' +
        '<div class="dy-pbar pub-bar"><button class="dy-back" data-pub-close="1">' + I.back + '</button>' +
          '<div class="dy-pname">选择照片</div>' +
          '<button class="pub-next' + (cnt ? '' : ' off') + '" data-pub-next="1">' + (cnt ? '下一步' + cnt + '/' + PUB_MAX : '下一步') + '</button></div>' +
        '<div class="pub-pick">' +
          '<button class="pub-tile pub-add" data-pub-upload="1"><span>+</span><i>从相册</i></button>' +
          lib +
        '</div>' +
        '<div class="pub-tip">可以一次选多张，最多 ' + PUB_MAX + ' 张；相册里的会自动压到 720 宽，不占地方</div>';
      return;
    }

    var desc = pubDraft || '';
    var tags = TAG_SUG.map(function (t) {
      return '<button class="pub-tag" data-pub-tag="' + t + '">#' + t + '</button>';
    }).join('');

    var cur = pubImgs[pubIdx] || '';
    var isCover = pubIdx === pubCover;
    var strips = pubImgs.map(function (src, i) {
      return '<div class="pub-st' + (i === pubIdx ? ' on' : '') + '" data-pub-idx="' + i + '" style="background-image:url(\'' + src + '\')">' +
        (i === pubCover ? '<span class="pub-stc">封面</span>' : '') +
        (pubImgs.length > 1 ? '<button class="pub-stx" data-pub-del="' + i + '">×</button>' : '') +
        '</div>';
    }).join('');

    var coverSrc = pubImgs[pubCover] || pubImgs[0] || '';
    var desc = pubDraft || '';
    var songTxt = pubSong
      ? (esc(pubSong.name + (pubSong.end ? ' · ' + fmtT(pubSong.start) + '-' + fmtT(pubSong.end) : '')) +
         (pubSong.mvTag ? ' <em class="pub2-mvs">' + (pubSong.mvTag === 'vision' ? '按图推荐' : '热门') + '</em>' : ''))
      : '填写音乐名称';

    /* 封面就位后，先问一句要不要按图找音乐；拒绝就这次不动 */
    if (pubImgs.length) {
      var ck = pubCover + ':' + String(pubImgs[pubCover] || '').length + ':' + String(pubImgs[pubCover] || '').slice(-24);
      if (ck !== pubMvKey) {
        pubMvKey = ck;
        if (!pubSong && pubMvState !== 'busy') pubMvState = 'ask';
      }
    } else {
      pubMvKey = '';
      if (pubMvState !== 'busy') pubMvState = 'idle';
    }
    var mvBar = '';
    if (!pubSong && pubMvState === 'ask') {
      mvBar = '<div class="pub2-mv">' +
        '<span class="pub2-mvtx">按图找首音乐？会用一次识图模型</span>' +
        '<button class="pub2-mvb on" data-pub-mv="1">找一首</button>' +
        '<button class="pub2-mvb" data-pub-mv="0">不用</button>' +
      '</div>';
    } else if (pubMvState === 'busy') {
      mvBar = '<div class="pub2-mv"><span class="pub2-mvtx"><i class="pub2-mvsp"></i>正在看图找音乐…</span></div>';
    }

    var strips = pubImgs.length > 1
      ? '<div class="pub2-strip">' + pubImgs.map(function (src, i) {
          return '<div class="pub2-st' + (i === pubIdx ? ' on' : '') + '" data-pub-idx="' + i + '" style="background-image:url(\'' + src + '\')">' +
            (i === pubCover ? '<span class="pub2-stc">封面</span>' : '') +
            '<button class="pub2-stx" data-pub-del="' + i + '">×</button>' +
            '</div>';
        }).join('') + '</div>'
      : '';

    var sug = '';
    if (pubChip === 'hash') {
      sug = '<div class="pub2-sugs">' + TAG_SUG.map(function (t) {
        return '<button class="pub2-sug" data-pub-tag="' + t + '">#' + t + '</button>';
      }).join('') + '</div>';
    } else if (pubChip === 'at') {
      sug = '<div class="pub2-sugs">' + accs.filter(function (a) { return a.id !== 'me'; }).map(function (a) {
        return '<button class="pub2-sug" data-pub2-atone="' + esc(a.name) + '">@' + esc(a.name) + '</button>';
      }).join('') + '</div>';
    }

    function p2row(ic, label, val, attr) {
      return '<button class="pub2-row" ' + attr + '><span class="ic">' + ic + '</span><b>' + label + '</b>' +
        (val ? '<i>' + val + '</i>' : '') + '<span class="ar">' + P2.arrow + '</span></button>';
    }

    host.innerHTML = '' +
      '<div class="pub2-shell">' +
        '<div class="pub2-head"><button class="pub2-back" data-pub-close="1">' + I.back + '</button>' +
          '<b>发布</b><span class="pub2-hold"></span></div>' +
        '<div class="pub2-body">' +
          '<div class="pub2-segwrap"><div class="pub2-seg">' +
            '<button class="' + (pubTab === 'works' ? 'on' : '') + '" data-pub2-tab="works">作品</button>' +
            '<button class="' + (pubTab === 'daily' ? 'on' : '') + '" data-pub2-tab="daily">日常</button>' +
          '</div></div>' +
          '<div class="pub2-compose">' +
            '<textarea id="dy-desc" class="pub2-desc" placeholder="添加作品描述…">' + esc(desc) + '</textarea>' +
            '<button class="pub2-thumbwrap" data-pub2-pick="1">' +
              (coverSrc
                ? '<span class="pub2-thumb" style="background-image:url(\'' + coverSrc + '\')"></span>'
                : '<span class="pub2-thumb empty">' + P2.img + '</span>') +
              '<span class="pub2-thumbbtn">选择</span>' +
            '</button>' +
          '</div>' +
          strips +
          '<div class="pub2-tools">' +
            '<button class="pub2-chip' + (pubChip === 'hash' ? ' on' : '') + '" data-pub2-hash="1"># 话题</button>' +
            '<button class="pub2-chip' + (pubChip === 'at' ? ' on' : '') + '" data-pub2-at="1">@ 角色</button>' +
          '</div>' +
          sug +
          mvBar +
          '<div class="pub2-list">' +
            p2row(P2.img, '选择图片或视频', pubImgs.length ? (pubImgs.length + ' 张') : '', 'data-pub2-pick="1"') +
            p2row(P2.ai, '生成画面', '下一版开', 'data-pub2-ai="1"') +
            p2row(I.music, '音乐', songTxt, 'data-pub-music="1"') +
            p2row(P2.lock, '谁可以看', pubPrivacy === 'private' ? '仅自己' : '公开', 'data-pub2-who="1"') +
          '</div>' +
        '</div>' +
        '<div class="pub2-foot"><button class="pub2-go" data-pub-go="1">发布</button></div>' +
      '</div>';
      '</div>';
  }
  /* ---------------- 视图切换 ---------------- */
  function switchView(v) {
    curView = v;
    ['home', 'profile', 'msg', 'friend', 'pub', 'detail', 'im', 'set', 'pool', 'search', 'notis', 'edit'].forEach(function (k) {
      var el = document.getElementById('dy-' + k);
      if (!el) return;
      el.classList.toggle('on', k === v);
    });
    var tabs = document.querySelectorAll('#page-douyin .dy-btab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', tabs[i].getAttribute('data-btab') === (v === 'profile' ? 'me' : v));
    }
    if (v !== 'home' && v !== 'detail') {
      // 离开首页/详情就收声音，下次回到首页又要她点一下才开始
      stopPostMusic();
      dyBgmOn = false;
      clearSlidePause();
    } else if (v === 'home' && !dyBgmOn) {
      markSlidePaused();
    }
    var btmEl = document.getElementById('dy-bottom');
    if (btmEl) {
      btmEl.style.display = (v === 'pub' || v === 'detail' || v === 'im' || v === 'set' || v === 'pool' || v === 'search' || v === 'notis' || v === 'edit') ? 'none' : 'flex';
      btmEl.classList.toggle('dy-btm-dark', v === 'home' || darkOn());
    }
    setThemeColor(v);
  }

  /* 状态栏跟着当前页走：视频流黑、其它页白 */
  function setThemeColor(v) {
    var m = document.querySelector('meta[name="theme-color"]');
    var dark = (typeof darkOn === 'function') ? darkOn() : false;
    if (m) m.setAttribute('content', ((v === 'home' || v === 'detail') || dark) ? '#0b0b0e' : '#fafafb');
  }

  /* ---------------- 配乐：选乐面板 + 播放 ---------------- */
  var pubSong = null;
  /* 按图找音乐：idle 未触发 / ask 等用户点 / busy 正在看图 / done 已配 / skip 本次不要 */
  var pubMvState = 'idle';
  var pubMvKey = '';
  var sMode = 'pub';
  var sTab = 'rec';
  var sFrom = '';
  var sKw = '';
  var sList = [];
  var sLoading = false;
  var sErr = '';
  var plLoaded = false;
  var plList = [];
  var dyAudio = null;
  var dyNowPid = '';
  var dyPlaying = false;
  var dyBgmOn = false;   // 首页要用户先点一下，才开始放背景音乐
  var dyBgmTip = false;  // 放不出来只提示一次，别每条都弹

  function ncCookie() {
    try {
      if (typeof window.__mzNeteaseCookie === 'function') return window.__mzNeteaseCookie() || '';
    } catch (e) {}
    return '';
  }

  function apiGet(path) {
    var c = ncCookie();
    var opts = c ? { headers: { 'x-netease-cookie': c } } : {};
    return fetch(path, opts).then(function (r) {
      if (!r.ok) throw new Error('http_' + r.status);
      return r.json();
    });
  }

  function normSong(x) {
    if (!x) return null;
    var id = String(x.neId || x.id || '').replace(/^ne-/, '');
    if (!/^\d+$/.test(id)) return null;
    return {
      id: id,
      name: x.name || x.title || '未命名',
      artist: String(x.artist || '').replace(/ · 网易云$/, ''),
      cover: String(x.cover || ''),
      fee: x.fee || 0
    };
  }

  function musicLine(p) {
    if (!p.song) return p.music || '原声';
    return p.song.name + ' - ' + p.song.artist;
  }

  function musicInner(p) {
    if (!p.song) return I.music + '<span>' + esc(p.music) + '</span>';
    var disc = '<b class="dy-dmini"' + (p.song.cover
      ? ' style="background-image:url(\'' + esc(p.song.cover) + '\')"'
      : '') + '></b>';
    return disc + '<span>' + esc(musicLine(p)) + '</span>';
  }

  /* ---------------- 按图找音乐 ---------------- */
  /* 缩到 512 再发，省流量也更快；模型只看氛围，不需要大图 */
  function shrinkForVision(src, cb) {
    var img = new Image();
    img.onload = function () {
      try {
        var r = Math.min(512 / img.width, 512 / img.height, 1);
        var w = Math.max(1, Math.round(img.width * r));
        var h = Math.max(1, Math.round(img.height * r));
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        cb(cv.toDataURL('image/jpeg', 0.72));
      } catch (e) { cb(''); }
    };
    img.onerror = function () { cb(''); };
    try { img.src = src; } catch (e) { cb(''); }
  }

  /* 让视觉模型只说三个搜索词：这本就是给搜索接口用的，不需要它写描述 */
  function visionTags(dataUrl) {
    return new Promise(function (resolve, reject) {
      var app = window.appData || {};
      var key = String(app.apiKey || '').trim();
      var base = String(app.apiBase || '').trim();
      var vis = String(app.visionModel || '').trim();
      var model = vis || String(app.model || '').trim();
      if (!key || !base || !model) { reject(new Error('没有配置模型')); return; }
      if (!vis && /deepseek|r1/i.test(model)) { reject(new Error('主模型看不了图')); return; }
      if (!/\/chat\/completions$/.test(base)) base = base.replace(/\/+$/, '') + '/chat/completions';
      var ctl = new AbortController();
      var timer = setTimeout(function () { ctl.abort(); }, 25000);
      fetch(base, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
        body: JSON.stringify({
          model: model,
          temperature: 0.3,
          max_tokens: 160,
          stream: false,
          messages: [
            { role: 'system', content: '你只输出严格 JSON：{"tags":["词1","词2","词3"]}，不要解释、不要 markdown。' },
            { role: 'user', content: [
              { type: 'text', text: '看这张图，给三个能用来搜音乐的中文关键词：一个写画面或场景（如 雪夜/海边/咖啡店），一个写情绪（如 安静/温柔/热烈），一个写配器或曲风（如 钢琴/吉他/电子）。只要三个词，用逗号分开的 JSON 数组。' },
              { type: 'image_url', image_url: { url: String(dataUrl) } }
            ] }
          ]
        })
      }).then(function (r) {
        clearTimeout(timer);
        if (!r.ok) throw new Error('model_' + r.status);
        return r.json();
      }).then(function (d) {
        var raw = d && d.choices && d.choices[0] && d.choices[0].message ? String(d.choices[0].message.content || '') : '';
        var mm = raw.match(/\{[\s\S]*\}/);
        var tags = [];
        if (mm) { try { tags = (JSON.parse(mm[0]).tags || []); } catch (e) { tags = []; } }
        if (!tags.length) tags = raw.replace(/[\[\]{}"]/g, '').split(/[,，、\n]+/);
        tags = tags.map(function (t) { return String(t || '').replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '').trim(); })
          .filter(function (t) { return t && t.length <= 10; }).slice(0, 3);
        resolve(tags);
      }).catch(function (e) { clearTimeout(timer); reject(e); });
    });
  }

  /* 搜歌接口偶尔会卡住，给个上限，别让转圈停在哪儿不动 */
  function withTimeout(p, ms) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { rej(new Error('timeout')); }, ms);
      p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); });
    });
  }

  function searchSongByKw(kw) {
    return withTimeout(apiGet('/api/music/search?kw=' + encodeURIComponent(kw)), 5000).then(function (d) {
      return ((d && d.songs) || []).map(normSong).filter(function (s) { return s && !s.fee; });
    });
  }

  function hotSong() {
    return withTimeout(apiGet('/api/music/recommend'), 6000).then(function (d) {
      var arr = ((d && d.songs) || []).map(normSong).filter(function (s) { return s && !s.fee; });
      if (!arr.length) return null;
      var s = arr[0];
      return { id: s.id, name: s.name, artist: s.artist, cover: s.cover || '', dur: s.dur || 0, mvTag: 'hot' };
    });
  }

  function autoPickSong() {
    var src = pubImgs[pubCover] || pubImgs[0] || '';
    if (!src) { pubMvState = 'idle'; renderPub(); return; }
    pubMvState = 'busy';
    renderPub();
    new Promise(function (res) {
      shrinkForVision(src, function (du) {
        if (!du) { res([]); return; }
        visionTags(du).then(res).catch(function () { res([]); });
      });
    }).then(function (tags) {
      tags = (tags || []).filter(function (t) { return t && String(t).trim(); }).slice(0, 3);
      if (!tags.length) return hotSong();
      /* 三个词一起搜，谁先有货用谁，别一个一个排队等 */
      var jobs = tags.map(function (t) {
        return searchSongByKw(t).then(function (arr) { return { kw: t, arr: arr }; }, function () { return { kw: t, arr: [] }; });
      });
      return Promise.all(jobs).then(function (rs) {
        for (var k = 0; k < rs.length; k++) {
          if (rs[k].arr && rs[k].arr.length) {
            var s = rs[k].arr[0];
            return { id: s.id, name: s.name, artist: s.artist, cover: s.cover || '', dur: s.dur || 0, mvTag: 'vision', mvWhy: rs[k].kw };
          }
        }
        return hotSong();
      });
    }).then(function (song) {
      if (!song) { pubMvState = 'idle'; renderPub(); toast('没找到合适的，你自己选一首吧'); return; }
      pubSong = { id: song.id, name: song.name, artist: song.artist, cover: song.cover || '', start: 0, end: 0, dur: song.dur || 0, mvTag: song.mvTag || 'hot' };
      pubMvState = 'done';
      renderPub();
      toast(song.mvTag === 'vision'
        ? ('按图配了：' + song.name + (song.mvWhy ? '（' + song.mvWhy + '）' : ''))
        : ('先配了首热门的：' + song.name));
    }).catch(function () {
      pubMvState = 'idle'; renderPub(); toast('没找到合适的，你自己选一首吧');
    });
  }
  /* 音乐地址缓存：同一条歌反复切来切去不再每次问服务器（地址有效期按 20 分钟算） */
  var bgmUrlCache = {};
  function bgmUrlFor(songId) {
    var c = bgmUrlCache[songId];
    if (c && (Date.now() - c.t) < 20 * 60000) return Promise.resolve(c.u);
    return apiGet('/api/music/url?id=' + encodeURIComponent(songId)).then(function (d) {
      var u = (d && (d.url || d.data && d.data[0] && d.data[0].url)) || '';
      if (!u) throw new Error('no_url');
      bgmUrlCache[songId] = { u: u, t: Date.now() };
      return u;
    });
  }

  /* 提前把下一条（再下一条）的音乐地址拿好，并把音频本体先下到本地缓存，
     这样滑过去不用等网络、也不用等缓冲，立刻就有声 */
  var warmEls = {};   // songId -> 只用于预下载的 Audio
  function preloadSong(songId, url) {
    if (!songId || !url || warmEls[songId]) return;
    try {
      var el = new Audio();
      el.preload = 'auto';
      el.muted = true;
      el.src = url;
      el.load();
      warmEls[songId] = el;
      var keys = Object.keys(warmEls);
      if (keys.length > 4) {
        var k0 = keys[0];
        try { warmEls[k0].src = ''; } catch (e) {}
        delete warmEls[k0];
      }
    } catch (e) {}
  }
  function warmBgmUrls() {
    var feed = document.getElementById('dy-feed');
    if (!feed) return;
    var h = feed.clientHeight || 1;
    var idx = Math.round((feed.scrollTop || 0) / h);
    for (var k = idx; k <= idx + 3; k++) {
      var s = feed.children[k];
      if (!s) continue;
      var pid = s.getAttribute('data-slide');
      var p = postOf(pid);
      if (!p || !p.song || !p.song.id) continue;
      (function (songId) {
        bgmUrlFor(songId).then(function (u) {
          // 当前这条也提前下：HTTP 缓存里有了，点下去就不用等缓冲
          preloadSong(songId, u);
        }).catch(function () {});
      })(p.song.id);
    }
  }

  function stopPostMusic() {
    /* 只暂停，不销毁元素：iOS 上同一条 Audio 被用户点过一次之后，后面换歌才不会被打回静音 */
    if (dyAudio) { try { dyAudio.pause(); } catch (e) {} }
    dyNowPid = '';
    dyPlaying = false;
    refreshMusicUI();
  }

  function refreshMusicUI() {
    var nodes = document.querySelectorAll('[data-music-pid]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].classList.toggle('playing', nodes[i].getAttribute('data-music-pid') === dyNowPid && dyPlaying);
    }
  }

  function pauseMomoAudio() {
    try { if (window._momoAudio && !window._momoAudio.paused) window._momoAudio.pause(); } catch (e) {}
  }

  function getDyAudio() {
    if (dyAudio) return dyAudio;
    var a = new Audio();
    a.preload = 'auto';
    a.volume = 0.9;
    a.addEventListener('ended', function () {
      if (dyAudio === a) { dyPlaying = false; dyNowPid = ''; refreshMusicUI(); }
    });
    dyAudio = a;
    return a;
  }

  /* 只负责「开始放这一条」，不做开关（自动跟条走这里） */
  function startPostMusic(pid) {
    var p = postOf(pid);
    if (!p || !p.song || !p.song.id) return false;
    var a = getDyAudio();
    /* 先把上一条掐掉：换条的那一下必须立刻安静，不能等新地址回来 */
    try { a.pause(); } catch (e) {}
    dyNowPid = pid;
    dyPlaying = false;
    refreshMusicUI();
    bgmUrlFor(p.song.id).then(function (u) {
      if (dyNowPid !== pid) return;   // 期间已经滑到别的条了
      pauseMomoAudio();
      var bgmSt = Number(p.song.start) || 0;
      var bgmEn = Number(p.song.end) || 0;
      try { a.pause(); } catch (e) {}
      a.src = u;
      a.onloadedmetadata = function () {
        try { if (bgmSt > 0 && bgmSt < (a.duration || 0)) a.currentTime = bgmSt; } catch (e) {}
      };
      a.ontimeupdate = function () {
        if (bgmEn > bgmSt && a.currentTime >= bgmEn) { try { a.currentTime = bgmSt; } catch (e) {} }
      };
      a.play().then(function () {
        if (dyNowPid === pid) { dyPlaying = true; refreshMusicUI(); warmBgmUrls(); }
      }).catch(function () {
        dyPlaying = false; refreshMusicUI();
        if (!dyBgmTip) { dyBgmTip = true; toast('再点一下画面，声音才放得出来'); }
      });
    }).catch(function () {
      if (dyNowPid === pid) { dyPlaying = false; dyNowPid = ''; refreshMusicUI(); }
      if (!dyBgmTip) { dyBgmTip = true; toast('这条的音乐现在放不了'); }
    });
    return true;
  }

  /* 点音乐行：放 / 停 切换 */
  function playPostMusic(pid) {
    var p = postOf(pid);
    if (!p || !p.song || !p.song.id) { toast('这条没配乐'); return; }
    if (dyNowPid === pid && dyAudio && !dyAudio.paused) { stopPostMusic(); return; }
    dyBgmOn = true;
    clearSlidePause();
    startPostMusic(pid);
  }

  /* --- 配乐：试听 + 选片段 --- */
  var prevAudio = null, prevId = '', prevPlaying = false;
  var segSong = null, segDur = 0, segA = 0, segB = 30, segAudio = null, segPlaying = false;
  var urlCache = {};
  var SEG_MIN = 2;

  function fmtT(sec) {
    sec = Math.max(0, Math.round(Number(sec) || 0));
    var m = Math.floor(sec / 60), r = sec % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function songUrl(id) {
    if (urlCache[id]) return Promise.resolve(urlCache[id]);
    return apiGet('/api/music/url?id=' + encodeURIComponent(id)).then(function (d) {
      var u = (d && (d.url || (d.data && d.data[0] && d.data[0].url))) || '';
      if (u) urlCache[id] = u;
      return u;
    });
  }

  function stopPreview() {
    if (prevAudio) { try { prevAudio.pause(); } catch (e) {} }
    prevAudio = null; prevId = ''; prevPlaying = false;
  }

  function trySong(id) {
    if (prevId === id && prevPlaying) { stopPreview(); renderSongList(); return; }
    stopPreview();
    prevId = id; prevPlaying = true;
    renderSongList();
    songUrl(id).then(function (u) {
      if (!u) { prevPlaying = false; prevId = ''; renderSongList(); toast('这首试听放不了'); return; }
      if (prevId !== id) return;
      var a = new Audio(u);
      a.volume = 0.85;
      prevAudio = a;
      pauseMomoAudio();
      a.addEventListener('ended', function () { if (prevAudio === a) { prevPlaying = false; renderSongList(); } });
      a.play().catch(function () { prevPlaying = false; renderSongList(); toast('点一下再放一次'); });
    }).catch(function () { prevPlaying = false; prevId = ''; renderSongList(); toast('网络没通，试听不了'); });
  }

  function stopSeg() {
    if (segAudio) { try { segAudio.pause(); } catch (e) {} }
    segPlaying = false;
  }

  function segHtml() {
    var x = segSong || {};
    return '' +
      '<div class="dys-mask" data-seg-close="1"></div>' +
      '<div class="dsp-sheet">' +
        '<div class="dsp-head"><button class="dys-x" data-seg-close="1">✕</button>' +
          '<div class="dsp-title">选取片段</div>' +
          '<button class="dsp-use" data-seg-use="1">用这段</button>' +
        '</div>' +
        '<div class="dsp-song">' +
          (x.cover ? '<div class="dsp-cov" style="background-image:url(\'' + esc(x.cover) + '\')"></div>' : '<div class="dsp-cov ph">♪</div>') +
          '<div class="dsp-sinfo"><b>' + esc(x.name || '') + '</b><span>' + esc(x.artist || '') + '</span></div>' +
          '<div class="dsp-len" id="dsp-len">读取中…</div>' +
        '</div>' +
        '<div class="dsp-track"><div class="dsp-cur" id="dsp-cur"></div><div class="dsp-sel" id="dsp-sel"></div></div>' +
        '<div class="dsp-rrow"><span>起点</span><input type="range" id="dsp-ra" min="0" max="600" step="1" value="0" disabled><b id="dsp-ta">0:00</b></div>' +
        '<div class="dsp-rrow"><span>终点</span><input type="range" id="dsp-rb" min="0" max="600" step="1" value="30" disabled><b id="dsp-tb">0:30</b></div>' +
        '<div class="dsp-acts">' +
          '<button class="dsp-play" id="dsp-play" data-seg-play="1" disabled>▶ 试听这段</button>' +
          '<button class="dsp-whole" data-seg-whole="1">用整首</button>' +
        '</div>' +
        '<div class="dsp-tip" id="dsp-tip">拖动两条滑块选一段，作品只放这段</div>' +
      '</div>';
  }

  function paintSeg() {
    var ra = document.getElementById('dsp-ra'), rb = document.getElementById('dsp-rb');
    if (segDur > 0) {
      if (ra) { ra.max = segDur; ra.value = segA; ra.disabled = false; }
      if (rb) { rb.max = segDur; rb.value = segB; rb.disabled = false; }
    }
    var ta = document.getElementById('dsp-ta'), tb = document.getElementById('dsp-tb');
    if (ta) ta.textContent = fmtT(segA);
    if (tb) tb.textContent = fmtT(segB);
    var len = document.getElementById('dsp-len');
    if (len) len.textContent = segDur > 0 ? ('共 ' + fmtT(segDur)) : '读取中…';
    var sel = document.getElementById('dsp-sel');
    var cur = document.getElementById('dsp-cur');
    if (sel) {
      var p1 = segDur > 0 ? (segA / segDur * 100) : 0;
      var p2 = segDur > 0 ? (segB / segDur * 100) : 8;
      if (p2 - p1 < 1) p2 = p1 + 1;
      sel.style.left = p1 + '%';
      sel.style.width = (p2 - p1) + '%';
    }
    if (cur && !segPlaying) cur.style.left = '0%';
    var pb = document.getElementById('dsp-play');
    if (pb) { pb.disabled = segDur <= 0; pb.textContent = segPlaying ? '❙❙ 暂停' : '▶ 试听这段'; }
    var tip = document.getElementById('dsp-tip');
    if (tip) tip.textContent = segDur > 0 ? ('已选 ' + Math.round(segB - segA) + ' 秒，作品只放这段') : '正在读这首歌的时长…';
  }

  function setSeg(a, b) {
    var top = segDur || 600;
    a = Math.max(0, Math.min(Number(a) || 0, top));
    b = Math.max(0, Math.min(Number(b) || 0, top));
    if (b < a + SEG_MIN) { if (a + SEG_MIN <= top) b = a + SEG_MIN; else a = Math.max(0, b - SEG_MIN); }
    segA = a; segB = b;
    paintSeg();
  }

  function renderSeg() {
    var host = document.getElementById('dy-songs');
    if (!host) return;
    host.innerHTML = segHtml();
    host.classList.add('on');
    var ra = document.getElementById('dsp-ra'), rb = document.getElementById('dsp-rb');
    if (ra) ra.addEventListener('input', function () { setSeg(Math.min(parseFloat(ra.value) || 0, segB - SEG_MIN), segB); });
    if (rb) rb.addEventListener('input', function () { setSeg(segA, Math.max(parseFloat(rb.value) || 0, segA + SEG_MIN)); });
    paintSeg();
  }

  function openSeg(x) {
    segSong = x; segDur = 0; segA = 0; segB = 30; segPlaying = false;
    stopPreview();
    stopSeg();
    renderSeg();
    songUrl(x.id).then(function (u) {
      if (!u) { toast('这首读不到音频，先用整首'); useSongWhole(); return; }
      if (!segSong || segSong.id !== x.id) return;
      var a = new Audio(u);
      a.preload = 'auto';
      a.volume = 0.9;
      segAudio = a;
      a.addEventListener('loadedmetadata', function () {
        segDur = Math.round(a.duration || 0);
        if (!segDur) return;
        if (segB > segDur) segB = segDur;
        if (segB < segA + SEG_MIN) { segB = Math.min(segDur, segA + SEG_MIN); }
        paintSeg();
      });
      a.addEventListener('timeupdate', function () {
        if (!segPlaying) return;
        if (segDur > 0 && a.currentTime >= segB) { try { a.currentTime = segA; } catch (e) {} }
        var cur = document.getElementById('dsp-cur');
        if (cur && segDur > 0) cur.style.left = Math.min(100, a.currentTime / segDur * 100) + '%';
      });
      a.addEventListener('ended', function () { segPlaying = false; paintSeg(); });
      try { a.load(); } catch (e) {}
    }).catch(function () { toast('读不到这首歌，先用整首'); useSongWhole(); });
  }

  function toggleSegPlay() {
    if (!segAudio || segDur <= 0) return;
    if (segPlaying) { try { segAudio.pause(); } catch (e) {} segPlaying = false; paintSeg(); return; }
    try { segAudio.currentTime = segA; } catch (e) {}
    pauseMomoAudio();
    segAudio.play().then(function () { segPlaying = true; paintSeg(); }).catch(function () { toast('放不了，再点一次'); });
  }

  function useSongWhole() {
    if (!segSong) return;
    pubSong = { id: segSong.id, name: segSong.name, artist: segSong.artist, cover: segSong.cover || '', start: 0, end: 0, dur: segDur || 0 };
    stopSeg();
    closeSongs();
    renderPub();
    toast('配乐：' + segSong.name);
  }

  function useSongSeg() {
    if (!segSong) return;
    if (segDur <= 0) { useSongWhole(); return; }
    var a = Math.round(segA), b = Math.round(segB);
    pubSong = { id: segSong.id, name: segSong.name, artist: segSong.artist, cover: segSong.cover || '', start: a, end: b, dur: segDur };
    stopSeg();
    closeSongs();
    renderPub();
    toast('配乐：' + segSong.name + ' · ' + fmtT(a) + '–' + fmtT(b));
  }

  /* --- 面板 --- */
  function openSongs(mode) {
    var host = document.getElementById('dy-songs');
    if (!host) return;
    sMode = (mode === 'pool') ? 'pool' : 'pub';
    renderSongs(true);
    host.classList.add('on');
    if (sTab === 'rec' && !sList.length) loadRec();
  }

  function closeSongs() {
    stopPreview();
    stopSeg();
    var host = document.getElementById('dy-songs');
    if (host) { host.classList.remove('on'); host.innerHTML = ''; }
  }

  function renderSongs(reset) {
    var host = document.getElementById('dy-songs');
    if (!host) return;
    if (reset || !host.innerHTML) {
      host.innerHTML =
        '<div class="dys-mask" data-song-close="1"></div>' +
        '<div class="dys-sheet">' +
          '<div class="dys-head"><button class="dys-x" data-song-close="1">✕</button><div class="dys-title">' + (sMode === 'pool' ? '加到配乐库' : '添加配乐') + '</div>' +
            (sMode !== 'pool' && pubSong ? '<button class="dys-clr" data-song-clear="1">不用了</button>' : '<span class="dys-clr-ph"></span>') +
          '</div>' +
          '<div class="dys-search"><input id="song-kw" class="dys-input" placeholder="搜歌名、歌手" maxlength="30" autocomplete="off">' +
            '<button class="dys-go" data-song-go="1">搜索</button></div>' +
          '<div class="dys-tabs">' +
            '<button class="dys-tab" data-song-tab="rec">推荐</button>' +
            '<button class="dys-tab" data-song-tab="pl">我的歌单</button>' +
          '</div>' +
          '<div class="dys-list" id="dys-list"></div>' +
        '</div>';
      var inp = document.getElementById('song-kw');
      if (inp) {
        var timer = null;
        inp.addEventListener('input', function () {
          if (timer) clearTimeout(timer);
          var kw = inp.value.trim();
          timer = setTimeout(function () {
            if (kw.length < 2) {
              sTab = 'rec'; sErr = '';
              if (sFrom === 'rec' && sList.length) renderSongs(false); else loadRec();
              return;
            }
            doSearch(kw);
          }, 700);
        });
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') doSearch(inp.value.trim());
        });
      }
    }
    var tabs = host.querySelectorAll('.dys-tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-song-tab') === sTab);
    renderSongList();
  }

  function renderSongList() {
    var l = document.getElementById('dys-list');
    if (!l) return;
    if (sLoading) { l.innerHTML = '<div class="dys-tip">正在找…</div>'; return; }
    if (sErr) { l.innerHTML = '<div class="dys-tip">' + esc(sErr) + '<button class="dys-retry" data-song-tab="' + sTab + '">重试</button></div>'; return; }
    if (!sList.length) {
      l.innerHTML = '<div class="dys-tip">' + (sTab === 'pl' ? '还没有读到你的歌单，去音乐里扫个码登录一下' : '没找到歌，换个关键词试试') + '</div>';
      return;
    }
    var hint = sTab === 'search' ? '<div class="dys-hint">「' + esc(sKw) + '」搜到 ' + sList.length + ' 首</div>' : '';
    l.innerHTML = hint + sList.map(function (x) {
      var on = pubSong && pubSong.id === x.id;
      return '<div class="dys-row' + (on ? ' on' : '') + '" data-song-pick="' + esc(x.id) + '">' +
        (x.cover ? '<div class="dys-cov" style="background-image:url(\'' + esc(x.cover) + '\')"></div>' : '<div class="dys-cov ph">♪</div>') +
        '<div class="dys-main"><b>' + esc(x.name) + '</b><span>' + esc(x.artist) + (x.fee ? ' · 会员' : '') + '</span></div>' +
        (sMode === 'pub' && !x.pl ? '<button class="dys-try' + (prevId === x.id && prevPlaying ? ' on' : '') + '" data-song-try="' + esc(x.id) + '">' + (prevId === x.id && prevPlaying ? '❙❙' : '▶') + '</button>' : '') +
        '<div class="dys-use">' + (sMode === 'pool' ? (inPool(x.id) ? '✓ 已在库' : '+ 入库') : (on ? '✓ 使用中' : '使用')) + '</div>' +
      '</div>';
    }).join('');
  }

  function loadRec() {
    sTab = 'rec';
    sLoading = true;
    sErr = '';
    renderSongList();
    apiGet('/api/music/recommend').then(function (d) {
      var arr = ((d && d.songs) || []).map(normSong).filter(Boolean);
      sList = arr;
      sFrom = 'rec';
      sLoading = false;
      if (!arr.length) sErr = '没拿到推荐';
      renderSongList();
    }).catch(function () {
      sLoading = false;
      sList = [];
      sErr = '网络没通，点重试再拉一次';
      renderSongList();
    });
  }

  function doSearch(kw) {
    if (!kw) return;
    sTab = 'search';
    sLoading = true;
    sErr = '';
    renderSongList();
    var tabs = document.querySelectorAll('.dys-tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.remove('on');
    apiGet('/api/music/search?kw=' + encodeURIComponent(kw)).then(function (d) {
      var arr = ((d && d.songs) || []).map(normSong).filter(Boolean);
      sList = arr;
      sFrom = 'search';
      sKw = kw;
      sLoading = false;
      if (!arr.length) sErr = '「' + kw + '」没搜到';
      renderSongList();
    }).catch(function () {
      sLoading = false;
      sList = [];
      sErr = '搜索没通，点重试再搜一次';
      renderSongList();
    });
  }

  function loadPlaylists() {
    if (plLoaded) return;
    sTab = 'pl';
    sLoading = true;
    renderSongList();
    apiGet('/api/music/my-playlists').then(function (d) {
      var list = (d && d.playlists) || [];
      plList = list;
      plLoaded = true;
      sLoading = false;
      if (!list.length) { sErr = '没读到你的歌单，先去音乐里扫码登录'; renderSongList(); return; }
      sFrom = 'pl';
      sList = list.map(function (p) {
        return { id: 'PL' + p.id, name: p.name, artist: (p.count || 0) + ' 首', cover: p.cover || '', fee: 0, pl: true };
      });
      renderSongList();
    }).catch(function () {
      sLoading = false;
      sErr = '歌单没读到，先登录网易云';
      renderSongList();
    });
  }

  function pickSongRow(id) {
    var x = null;
    for (var i = 0; i < sList.length; i++) if (sList[i].id === id) x = sList[i];
    if (!x) return;
    if (sMode === 'pool') {
      if (x.pl) { toast('歌单里的歌下一版可选'); return; }
      if (inPool(x.id)) { toast('这首已经在库里了'); return; }
      poolAdd(x);
      renderSongList();
      toast('已加到配乐库：' + x.name);
      return;
    }
    if (x.pl) { toast('歌单里的歌下一版可选'); return; }
    openSeg(x);
  }

  /* ---------------- 配乐库：给角色的歌单（按情绪标签挑） ---------------- */
  var MOODS = ['难过', '想哭', '委屈', '被爱', '开心', '生气', '平静', '深夜', '下雨', '散步', '告别', '期待'];

  function inPool(id) {
    var l = S.pool || [];
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return true;
    return false;
  }

  function poolAdd(x) {
    if (!S.pool) S.pool = [];
    if (inPool(x.id)) return;
    S.pool.push({ id: x.id, name: x.name, artist: x.artist || '', cover: x.cover || '', moods: [], note: '', at: Date.now() });
    save();
    renderPool();
  }

  function poolDel(id) {
    S.pool = (S.pool || []).filter(function (x) { return x.id !== id; });
    save();
    renderPool();
    toast('已移出配乐库');
  }

  function poolMood(id, mood) {
    var l = S.pool || [];
    var on = false;
    for (var i = 0; i < l.length; i++) {
      if (l[i].id !== id) continue;
      if (!l[i].moods) l[i].moods = [];
      var k = l[i].moods.indexOf(mood);
      if (k >= 0) { l[i].moods.splice(k, 1); on = false; }
      else { l[i].moods.push(mood); on = true; }
    }
    save();
    return on;
  }

  function poolNote(id, note) {
    var l = S.pool || [];
    for (var i = 0; i < l.length; i++) if (l[i].id === id) l[i].note = String(note || '').slice(0, 40);
    save();
  }

  function renderPool() {
    var host = document.getElementById('dy-pool');
    if (!host) return;
    var list = S.pool || [];
    var body;
    if (!list.length) {
      body = '<div class="pool-empty">' +
        '<b>还没有歌</b>' +
        '<p>先加几首他真的会听的歌，再给每首打上情绪标签。他发作品的时候，就按当时的情绪从这里面挑。</p>' +
        '</div>';
    } else {
      body = list.map(function (x) {
        var moods = MOODS.map(function (m) {
          var on = (x.moods || []).indexOf(m) >= 0;
          return '<button class="pool-mood' + (on ? ' on' : '') + '" data-pool-mood="' + m + '" data-pool-song="' + esc(x.id) + '">' + m + '</button>';
        }).join('');
        return '<div class="pool-item">' +
          '<div class="pool-top">' +
            (x.cover ? '<div class="pool-cov" style="background-image:url(\'' + esc(x.cover) + '\')"></div>' : '<div class="pool-cov ph">♪</div>') +
            '<div class="pool-main"><b>' + esc(x.name) + '</b><span>' + esc(x.artist || '') + '</span></div>' +
            '<button class="pool-del" data-pool-del="' + esc(x.id) + '">移除</button>' +
          '</div>' +
          '<div class="pool-moods">' + moods + '</div>' +
          '<input class="pool-note" data-pool-note="' + esc(x.id) + '" maxlength="40" placeholder="写给角色一句，比如：他失眠的时候听这个" value="' + esc(x.note || '') + '">' +
        '</div>';
      }).join('');
    }
    var cnt = list.length;
    host.innerHTML =
      '<div class="dy-pbar"><button class="dy-back" data-pool-back="1">' + I.back + '</button>' +
        '<div class="dy-pname">配乐库</div><button class="pool-add" data-pool-add="1">＋ 加歌</button></div>' +
      '<div class="pool-body">' +
        (cnt ? '<div class="pool-cap">' + cnt + ' 首 · 点标签就是给它贴情绪</div>' : '') +
        body +
        (cnt ? '<div class="pool-foot">没有对得上的情绪时，他就不配乐，用原声。</div>' : '') +
      '</div>';
    var notes = host.querySelectorAll('[data-pool-note]');
    for (var i = 0; i < notes.length; i++) {
      notes[i].addEventListener('blur', function () {
        poolNote(this.getAttribute('data-pool-note'), this.value);
      });
    }
  }

  function openPool(from) {
    poolFrom = from || curView || 'set';
    renderPool();
    switchView('pool');
    var host = document.getElementById('dy-pool');
    if (host) host.scrollTop = 0;
  }
  var poolFrom = 'set';

  /* ---------------- 角色自己发作品：按情绪从配乐库挑歌 ---------------- */
  /* 情绪 -> 画面（本地素材下标的语义：0 河边栈道 1 雪地柴犬 2 砂锅 3 橘猫 4 雨夜便利店 5 高架黄昏） */
  var MOOD_IMG = { 难过: 4, 想哭: 4, 委屈: 4, 被爱: 2, 开心: 1, 生气: 5, 平静: 3, 深夜: 4, 下雨: 4, 散步: 0, 告别: 5, 期待: 5 };
  var MOOD_TAG = { 难过: '一个人', 想哭: '夜里', 委屈: '说不出话', 被爱: '被惦记着', 开心: '今天很开心', 生气: '有点烦', 平静: '慢慢来', 深夜: '又醒了', 下雨: '下雨天', 散步: '城市散步', 告别: '往前走吧', 期待: '等一件小事' };
  var MOOD_TEXT = {
    难过: ['今天有点难过，说不清为什么。', '不太想说话，就想在这里坐一会儿。'],
    想哭: ['眼睛有点酸，可能是最近睡太少了。', '想找人说话，又不知道从哪句开始。'],
    委屈: ['明明没做错什么，怎么还是觉得委屈。', '有些话咽下去了，就当没听见。'],
    被爱: ['今天被人惦记了一下，一整天都轻了。', '原来有人记得我说过的小事。'],
    开心: ['今天心情挺好的，没什么特别的理由。', '遇到一件很小但很顺的事，就够了。'],
    生气: ['有点烦，不想解释。', '算了，不说了，越说越气。'],
    平静: ['就这么坐着，什么也不做，也挺好。', '今天没什么起伏，安安静静的。'],
    深夜: ['又是这个点醒着，陪你一起也行。', '夜里的安静，有时候比白天好。'],
    下雨: ['下雨了，窗上是整个世界的声音。', '雨声挺好听的，就是有点凉。'],
    散步: ['出来走了一圈，风比想象中暖。', '绕了远路，正好把脑子放空。'],
    告别: ['有些事到这里就算了吧，往前看。', '说再见的时候，我没敢回头。'],
    期待: ['明天好像会有一件小事发生，我在等。', '有点期待，又不敢太期待。']
  };
  /* 一天里不同时段更像会有的情绪 */
  function timeMoods() {
    var h = new Date().getHours();
    if (h < 6) return ['深夜', '想哭', '难过'];
    if (h < 9) return ['平静', '期待', '散步'];
    if (h < 14) return ['平静', '开心', '散步'];
    if (h < 18) return ['散步', '期待', '开心'];
    if (h < 22) return ['被爱', '难过', '散步', '想哭'];
    return ['深夜', '想哭', '难过'];
  }
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pickImg(mood) {
    var main = (MOOD_IMG[mood] != null ? MOOD_IMG[mood] : 3);
    var used = [];
    (S.posts || []).slice(0, 4).forEach(function (p) {
      if (p.acc === 'role' && p.img != null && !isNaN(Number(p.img))) used.push(Number(p.img));
    });
    if (used.indexOf(main) < 0) return main;
    var alt = [0, 1, 2, 3, 4, 5].filter(function (i) { return used.indexOf(i) < 0; });
    return alt.length ? alt[Math.floor(Math.random() * alt.length)] : main;
  }
  function pickMood() {
    var list = timeMoods();
    var last = (S.auto && S.auto.lastMood) || '';
    if (list.length > 1) list = list.filter(function (m) { return m !== last; });
    return list[Math.floor(Math.random() * list.length)] || '平静';
  }
  /* 池子里挑一首对得上这个情绪的歌；没有就 null（用原声） */
  function poolPick(mood) {
    var pool = S.pool || [];
    var hit = pool.filter(function (x) { return (x.moods || []).indexOf(mood) >= 0; });
    if (!hit.length) return null;
    return hit[Math.floor(Math.random() * hit.length)];
  }
  function ago(ts) {
    var d = (Date.now() - ts) / 1000;
    if (d < 60) return '刚刚';
    if (d < 3600) return Math.floor(d / 60) + '分钟前';
    if (d < 86400) return Math.floor(d / 3600) + '小时前';
    if (d < 86400 * 7) return Math.floor(d / 86400) + '天前';
    var dt = new Date(ts);
    return (dt.getMonth() + 1) + '月' + dt.getDate() + '日';
  }
  /* 带上时间戳的作品，每次进来把「刚刚」刷成真实相对时间 */
  function refreshTimes() {
    var ch = false;
    (S.posts || []).forEach(function (p) {
      if (!p.ts) return;
      var t = ago(p.ts);
      if (t !== p.time) { p.time = t; ch = true; }
    });
    if (ch) save();
  }

  /* 角色发一条：情绪 -> 画面 -> 文案 -> 从配乐库挑歌 */
  function rolePost(reason) {
    var r = accOf('role');
    var mood = pickMood();
    var song = poolPick(mood);
    var texts = MOOD_TEXT[mood] || MOOD_TEXT['平静'];
    var p = {
      id: 'r' + Date.now().toString(36),
      acc: 'role',
      img: pickImg(mood),
      mood: mood,
      text: texts[Math.floor(Math.random() * texts.length)],
      tags: [MOOD_TAG[mood] || '日常'],
      likes: rnd(12, 900), cmts: rnd(0, 28), saves: rnd(0, 18), shares: rnd(0, 6),
      time: '刚刚',
      ts: Date.now(),
      music: song ? (song.name + ' - ' + (song.artist || '网易云')) : ('原声 - ' + r.name)
    };
    if (song) p.song = { id: song.id, name: song.name, artist: song.artist || '', cover: song.cover || '' };
    S.posts.unshift(p);
    if (!S.auto) S.auto = { on: false, every: 30, last: 0, lastMood: '' };
    S.auto.lastMood = mood;
    save();

    /* 他发东西的时候，也会回头给你最新那条点个赞或者留句话 */
    var minePs = myPosts();
    if (minePs.length && Math.random() < 0.75) {
      var isCmt = Math.random() < 0.6;
      pushNoti(isCmt ? 'cmt' : 'like', 'role', minePs[0].id, isCmt ? rndOf(NOTI_SAY) : '');
    }

    /* 首页流插到最前面，但不能把正在看的那条顶掉：多补一屏的滚动位置 */
    var feed = document.getElementById('dy-feed');
    var st = feed ? feed.scrollTop : 0;
    renderHome();
    if (feed && feed.scrollTop === 0 && st > 0) feed.scrollTop = st + (feed.clientHeight || 0);
    renderFriend();
    return p;
  }

  /* 到点就发一条（开关打开后由 60 秒一次的定时器驱动） */
  function checkAuto() {
    var a = S.auto;
    if (!a || !a.on) return;
    var now = Date.now();
    if (!a.last) { a.last = now; save(); return; }
    if (now - a.last < (a.every || 30) * 60000) return;
    a.last = now;
    save();
    rolePost('auto');
  }

  var frCache = '';
  function friendCard(p) {
    var a = accOf(p.acc);
    var tagline = (p.tags || []).map(function (t) { return '<span class="fr-tag">#' + esc(t) + '</span>'; }).join(' ');
    return '<article class="fr-card" data-cell="' + p.id + '">' +
      '<div class="fr-head">' +
        '<div class="fr-ava' + avaCls(a) + '" style="' + avaStyle(a) + '"></div>' +
        '<div class="fr-who"><b>' + esc(a.name) + '</b><span>' + esc(p.time) + '</span></div>' +
        '<button class="fr-like" data-like="' + p.id + '">' + I.heart + '<span>' + num(likeCount(p)) + '</span></button>' +
      '</div>' +
      '<div class="fr-cover" style="background-image:url(\'' + picUri(postImgs(p)[0] != null ? postImgs(p)[0] : p.img) + '\')"></div>' +
      '<div class="fr-text">' + esc(p.text) + ' ' + tagline + '</div>' +
      '<div class="fr-music" data-music-pid="' + p.id + '">' + musicInner(p) + '</div>' +
    '</article>';
  }
  /* ---------------- 搜索：作品 / 账号 / 话题 ---------------- */
  var seKw = '';
  var seFrom = 'home';
  var seTimer = null;

  function histAdd(kw) {
    kw = String(kw || '').trim();
    if (!kw) return;
    S.searches = [kw].concat((S.searches || []).filter(function (x) { return x !== kw; })).slice(0, 10);
    save();
  }
  function hotTags() {
    var m = {}, arr = [];
    (S.posts || []).forEach(function (p) {
      (p.tags || []).forEach(function (t) { if (t) m[t] = (m[t] || 0) + 1; });
    });
    Object.keys(m).forEach(function (t) { arr.push({ t: t, n: m[t] }); });
    arr.sort(function (a, b) { return b.n - a.n; });
    return arr;
  }
  function matchPost(p, kw) {
    var k = kw.toLowerCase();
    if (String(p.text || '').toLowerCase().indexOf(k) >= 0) return true;
    if ((p.tags || []).join(' ').toLowerCase().indexOf(k) >= 0) return true;
    return String(accOf(p.acc).name || '').toLowerCase().indexOf(k) >= 0;
  }
  function matchAcc(a, kw) {
    var k = kw.toLowerCase();
    return String(a.name || '').toLowerCase().indexOf(k) >= 0 ||
      String(a.bio || '').toLowerCase().indexOf(k) >= 0;
  }
  function setSeKw(kw) {
    seKw = kw;
    var i = document.getElementById('se-kw');
    if (i) i.value = kw;
    renderSearchBody();
  }
  function renderSearchBody() {
    var box = document.getElementById('se-body');
    if (!box) return;
    var kw = String(seKw || '').trim();
    if (!kw) {
      var hist = (S.searches || []);
      var hot = hotTags().slice(0, 10);
      box.innerHTML =
        (hist.length
          ? '<div class="se-sec"><div class="se-cap">搜索历史</div><div class="se-chips">' +
              hist.map(function (h) { return '<button class="se-chip" data-se-hist="' + esc(h) + '">' + esc(h) + '</button>'; }).join('') +
            '</div></div>'
          : '') +
        '<div class="se-sec"><div class="se-cap">猜你想搜</div><div class="se-chips">' +
          (hot.length
            ? hot.map(function (x) { return '<button class="se-chip hot" data-se-tag="' + esc(x.t) + '">#' + esc(x.t) + (x.n > 1 ? '<i>' + x.n + '</i>' : '') + '</button>'; }).join('')
            : '<div class="se-none">还没有话题，先去发一条带话题的作品</div>') +
        '</div></div>' +
        '<div class="se-tip">搜角色名能搜到他的号，搜话题能搜到带这个话题的作品。</div>';
      return;
    }
    var posts = (S.posts || []).filter(function (p) { return matchPost(p, kw); });
    var accs = (S.accounts || []).filter(function (a) { return matchAcc(a, kw); });
    var tags = hotTags().filter(function (x) { return x.t.indexOf(kw) >= 0; });
    if (!posts.length && !accs.length && !tags.length) {
      box.innerHTML = '<div class="se-none big"><b>没搜到「' + esc(kw) + '」</b>换个词试试，比如角色名、话题，或者作品里出现过的话</div>';
      return;
    }
    var html = '';
    if (accs.length) {
      html += '<div class="se-sec"><div class="se-cap">账号' + (accs.length > 1 ? '<span>' + accs.length + '</span>' : '') + '</div>' +
        accs.slice(0, 6).map(function (a) {
          return '<div class="se-acc" data-open="' + esc(a.id) + '">' +
              '<div class="se-ava' + avaCls(a) + '" style="' + avaStyle(a) + '"></div>' +
              '<div class="se-atx"><b>' + esc(a.name) + '</b><span>' + esc(a.bio || ('音符号 ' + a.handle)) + '</span></div>' +
              (a.id === 'me' ? '' : '<button class="se-fol' + (S.follow[a.id] ? ' on' : '') + '" data-follow-acc="' + esc(a.id) + '">' + (S.follow[a.id] ? '已关注' : '关注') + '</button>') +
            '</div>';
        }).join('') + '</div>';
    }
    if (tags.length) {
      html += '<div class="se-sec"><div class="se-cap">话题</div><div class="se-chips">' +
        tags.map(function (x) { return '<button class="se-chip hot" data-se-tag="' + esc(x.t) + '">#' + esc(x.t) + (x.n > 1 ? '<i>' + x.n + '</i>' : '') + '</button>'; }).join('') +
        '</div></div>';
    }
    if (posts.length) {
      html += '<div class="se-sec"><div class="se-cap">作品' + (posts.length > 1 ? '<span>' + posts.length + '</span>' : '') + '</div><div class="dy-grid">' +
        posts.map(function (p) {
          return '<button class="dy-cell" data-cell="' + p.id + '" data-bg="' + picOf(p) + '" style="background-color:#1b1d24">' +
            '<span class="dy-cellnum">' + I.play + num(likeCount(p)) + '</span>' +
            ((p.imgs && p.imgs.length > 1) ? '<span class="dy-cellmulti">' + p.imgs.length + '</span>' : '') +
          '</button>';
        }).join('') + '</div></div>';
    }
    box.innerHTML = html;
  }
  function openSearch(from, kw) {
    seFrom = from || curView || 'home';
    seKw = kw || '';
    var host = document.getElementById('dy-search');
    if (!host) return;
    host.innerHTML =
      '<div class="dy-pbar se-bar">' +
        '<button class="dy-back" data-se-back="1">' + I.back + '</button>' +
        '<div class="se-field">' +
          '<input id="se-kw" placeholder="搜作品、角色、话题" autocomplete="off" value="' + esc(seKw) + '">' +
          '<button class="se-go" data-se-go="1">搜索</button>' +
        '</div>' +
      '</div>' +
      '<div class="se-body" id="se-body"></div>';
    renderSearchBody();
    switchView('search');
    host.scrollTop = 0;
    setTimeout(function () {
      var i = document.getElementById('se-kw');
      if (i && !seKw) i.focus();
    }, 360);
  }

  /* ---------------- 作品详情（点作品格进来，图集左右滑） ---------------- */
  var detailPid = '';
  var detailFrom = 'home';

  function renderDetail(pid) {
    var host = document.getElementById('dy-detail');
    var p = postOf(pid);
    if (!host || !p) return;
    detailPid = pid;
    var list = postImgs(p);
    var a = accOf(p.acc);
    var liked = !!S.liked[p.id];
    var saved = !!S.saved[p.id];
    var followed = !!S.follow[a.id];
    var tags = (p.tags || []).map(function (t) { return '<span class="dy-tag">#' + esc(t) + '</span>'; }).join(' ');
    var multi = list.length > 1;
    var cells = list.map(function (u) {
      return '<div class="dt-cell"><img src="' + picUri(u) + '" alt=""></div>';
    }).join('');
    var dots = multi ? ('<div class="dt-dots">' + list.map(function (u, i) {
      return '<i class="' + (i === 0 ? 'on' : '') + '"></i>';
    }).join('') + '</div>') : '';
    host.innerHTML =
      '<div class="dt-stage" id="dt-stage">' +
        '<div class="dt-scroll" id="dt-scroll">' + cells + '</div>' + dots +
        '<div class="dt-top">' +
          '<button class="dt-back" data-detail-close="1" aria-label="返回">' + I.back + '</button>' +
          (multi ? '<span class="dt-page" id="dt-page">1/' + list.length + '</span>' : '') +
          '<button class="dt-more" data-detail-more="1" aria-label="更多">' + I.more + '</button>' +
        '</div>' +
        '<aside class="dt-rail">' +
          '<div class="dy-avabox">' +
            '<div class="dy-avaimg' + avaCls(a) + '" data-open="' + a.id + '" style="' + avaStyle(a) + '"></div>' +
            (a.id === 'me' ? '' : '<button class="dy-plus' + (followed ? ' followed' : '') + '" data-follow="' + a.id + '">' + (followed ? '✓' : '+') + '</button>') +
          '</div>' +
          '<button class="dy-act' + (liked ? ' liked' : '') + '" data-like="' + p.id + '">' + I.heart + '<span>' + num(likeCount(p)) + '</span></button>' +
          '<button class="dy-act" data-detail-cmt="1">' + I.cmt + '<span>' + num(p.cmts) + '</span></button>' +
          '<button class="dy-act' + (saved ? ' saved' : '') + '" data-save="' + p.id + '">' + I.star + '<span>' + num(p.saves + (saved ? 1 : 0)) + '</span></button>' +
          '<button class="dy-act" data-share="' + p.id + '">' + I.share + '<span>' + num(p.shares) + '</span></button>' +
        '</aside>' +
      '</div>' +
      '<div class="dt-info">' +
        '<div class="dt-aut">@' + esc(a.name) + ' <b class="dy-kind">图文</b> <small>· ' + esc(p.time) + '</small></div>' +
        '<div class="dt-text">' + esc(p.text) + ' ' + tags + '</div>' +
        '<div class="dt-music" data-music-pid="' + p.id + '">' + musicInner(p) + '</div>' +
      '</div>';
  }

  function bindDetailScroll() {
    var sc = document.getElementById('dt-scroll');
    if (!sc || sc.__dtBound) return;
    sc.__dtBound = true;
    sc.addEventListener('scroll', function () {
      if (sc.__dtRaf) return;
      sc.__dtRaf = requestAnimationFrame(function () {
        sc.__dtRaf = 0;
        var n = sc.querySelectorAll('.dt-cell').length || 1;
        var i = Math.round(sc.scrollLeft / (sc.clientWidth || 1));
        i = Math.min(n - 1, Math.max(0, i));
        var pg = document.getElementById('dt-page');
        if (pg) pg.textContent = (i + 1) + '/' + n;
        var ds = document.querySelectorAll('#dy-detail .dt-dots i');
        for (var k = 0; k < ds.length; k++) ds[k].classList.toggle('on', k === i);
      });
    }, { passive: true });
  }

  function openDetail(pid, from) {
    if (!postOf(pid)) return;
    detailFrom = from || curView || 'home';
    renderDetail(pid);
    bindDetailScroll();
    switchView('detail');
    var sc = document.getElementById('dt-scroll');
    if (sc) sc.scrollLeft = 0;
    if (postOf(pid).song) playPostMusic(pid);
  }

  function closeDetail() {
    var allow = { profile: 1, msg: 1, friend: 1, search: 1, notis: 1 };
    var back = allow[detailFrom] ? detailFrom : 'home';
    closeComments();
    stopPostMusic();
    closeSongs();
    switchView(back);
    var host = document.getElementById('dy-detail');
    if (host) host.innerHTML = '';
  }

  /* ---------------- 评论面板（点评论从底部升起来） ---------------- */
  var CMT_BANK = [
    [
      { u: '小满在散步', text: '这条路我也走过，黄昏那会儿最好看', likes: 312, time: '1天前', ip: '福建', reply: '桥下面那个台阶，往左走到头就到' },
      { u: '爬到树上睡觉', text: '拍得好干净，一点杂人都没有', likes: 88, time: '2天前', ip: '广东', reply: '' },
      { u: '一碗半', text: '看完想出门走走了', likes: 46, time: '3天前', ip: '浙江', reply: '' },
      { u: '咸鱼翻个身', text: '我们这的晚霞从来没这么橙过，羡慕', likes: 21, time: '4天前', ip: '四川', reply: '' }
    ],
    [
      { u: '周末不加班', text: '这锅看着就香，求个做法', likes: 206, time: '昨天', ip: '福建', reply: '牛腩先焯水，土豆后下，小火四十分钟' },
      { u: '三号线最后一班', text: '大晚上刷到这个，饿了', likes: 133, time: '1天前', ip: '北京', reply: '' },
      { u: '陈皮糖', text: '砂锅底下垫一层土豆不粘', likes: 57, time: '2天前', ip: '湖南', reply: '' },
      { u: '早八人', text: '那手机是在看菜谱吧哈哈', likes: 29, time: '3天前', ip: '江苏', reply: '' }
    ],
    [
      { u: '蹭饭的猫', text: '这个表情笑死了', likes: 402, time: '昨天', ip: '福建', reply: '它每天都这样，装可怜骗罐头' },
      { u: '一只咕咕', text: '毛毯哪买的，看着好软', likes: 77, time: '1天前', ip: '上海', reply: '' },
      { u: '楼下有只狗', text: '猫：我在思考人生', likes: 63, time: '2天前', ip: '山东', reply: '' },
      { u: '拾光', text: '圆得像一颗球', likes: 18, time: '3天前', ip: '云南', reply: '' }
    ],
    [
      { u: '小满在散步', text: '第一张最好看', likes: 95, time: '昨天', ip: '福建', reply: '' },
      { u: '阿柚', text: '一直在等更新', likes: 34, time: '2天前', ip: '广东', reply: '这两天拍了新的' },
      { u: '慢一点', text: '这组图有味道', likes: 22, time: '3天前', ip: '江苏', reply: '' }
    ]
  ];

  var cmtPid = '';
  var cmtReply = null;
  var cmtDel = null;
  var cmtDraft = '';
  var cmtOpen = {};
  var cmtJumpTop = false;

  var REP_BACK = ['对，就是这个感觉', '哈哈你懂我', '谢谢你还特意回我', '下次一起', '这条我记下了', '你也是福建的啊', '说得我更想去了'];


  function pickBank(p) {
    var key = String((p.text || '') + ' ' + ((p.tags || []).join(' ')));
    var t = [
      { k: ['汤', '锅', '饭', '菜', '砂锅', '炖', '厨', '食材', '吃'], i: 1 },
      { k: ['猫', '狗', '毛毯', '毛线', '宠物'], i: 2 },
      { k: ['走', '散步', '晚霞', '黄昏', '街头', '路上', '风景', '雨', '城市'], i: 0 }
    ];
    for (var i = 0; i < t.length; i++) {
      for (var j = 0; j < t[i].k.length; j++) {
        if (key.indexOf(t[i].k[j]) >= 0) return CMT_BANK[t[i].i] || CMT_BANK[0];
      }
    }
    var idx = 0;
    for (var m = 0; m < S.posts.length; m++) if (S.posts[m].id === p.id) { idx = m; break; }
    return CMT_BANK[idx % CMT_BANK.length] || CMT_BANK[0];
  }

  function seedReps(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      out.push({ id: 's' + (i + 1), u: list[i][0], text: list[i][1], time: list[i][2], ip: '', mine: false, liked: false });
    }
    return out;
  }

  var SEED_REPS = [
    ['阿柚', '我也是路过看到的，那天云比这个还红', '2天前'],
    ['陈皮糖', '刚从那回来，风确实大', '1天前'],
    ['一只咕咕', '收藏了，等个好天气去', '1天前'],
    ['慢一点', '这个角度是站在桥右边拍的吧', '昨天']
  ];

  function seedCmts(p) {
    var bank = pickBank(p);
    var out = [];
    for (var k = 0; k < bank.length; k++) {
      var c = bank[k];
      out.push({ id: 'c' + (k + 1), u: c.u, text: c.text, likes: c.likes, time: c.time, ip: c.ip, reply: c.reply || '', mine: false, liked: false });
    }
    return out;
  }

  function commentsOf(p) {
    if (!S.comments) S.comments = {};
    if (!S.comments[p.id]) S.comments[p.id] = seedCmts(p);
    var list = S.comments[p.id];
    if (list[0] && !list[0].replies && !list[0].mine) list[0].replies = seedReps(SEED_REPS);
    return list;
  }

  function cmtConfirmBar(cid, rid) {
    return '<div class="dyc-cf"><span>删除这条评论？</span>' +
      '<button data-cmt-delno="1">再想想</button>' +
      '<button class="ok" data-cmt-delok="' + cid + '"' + (rid ? ' data-cmt-rid="' + rid + '"' : '') + '>删除</button></div>';
  }

  function cmtSub(c, r) {
    var del = (cmtDel && cmtDel.cid === c.id && cmtDel.rid === r.id) ? cmtConfirmBar(c.id, r.id) : '';
    return '<div class="dyc-srow">' +
      '<div class="dyc-su">' + esc(r.u) + (r.mine ? '<i>我</i>' : '') + '</div>' +
      '<div class="dyc-st">' + (r.to ? '<span class="dyc-at">回复 @' + esc(r.to) + '</span>' : '') + esc(r.text) + '</div>' +
      '<div class="dyc-sm"><span>' + esc(r.time) + '</span>' +
        '<div class="dyc-mb">' +
          (r.mine ? '<button class="dyc-act" data-cmt-del="' + c.id + '" data-cmt-rid="' + r.id + '">删除</button>' : '') +
          '<button class="dyc-act" data-cmt-replyto="' + c.id + '" data-cmt-rid="' + r.id + '">回复</button>' +
        '</div>' +
      '</div>' + del +
    '</div>';
  }

  function cmtRow(c) {
    var rs = c.replies || [];
    var byAuthor = c.reply ? ('<div class="dyc-reply"><b>作者</b>' + esc(c.reply) + '</div>') : '';
    var folded = (!cmtOpen[c.id] && rs.length > 2);
    var shown = folded ? rs.slice(0, 2) : rs;
    var toggle = '';
    if (rs.length > 2) {
      toggle = folded
        ? '<button class="dyc-morebtn" data-cmt-expand="' + c.id + '">展开 ' + (rs.length - 2) + ' 条回复</button>'
        : '<button class="dyc-morebtn up" data-cmt-fold="' + c.id + '">收起</button>';
    }
    var subs = '';
    if (shown.length) {
      subs = '<div class="dyc-sub">' + shown.map(function (r) { return cmtSub(c, r); }).join('') + toggle + '</div>';
    }
    var del = (cmtDel && cmtDel.cid === c.id && !cmtDel.rid) ? cmtConfirmBar(c.id, '') : '';
    return '<div class="dyc-row">' +
      '<div class="dyc-ava' + (c.mine ? ' me' : '') + '"></div>' +
      '<div class="dyc-main">' +
        '<div class="dyc-u">' + esc(c.u) + (c.mine ? '<i>我</i>' : '') + '</div>' +
        '<div class="dyc-t">' + esc(c.text) + '</div>' +
        '<div class="dyc-m"><span>' + esc(c.time) + (c.ip ? ' · ' + esc(c.ip) : '') + '</span>' +
          '<div class="dyc-mb">' +
            (c.mine ? '<button class="dyc-act" data-cmt-del="' + c.id + '">删除</button>' : '') +
            '<button class="dyc-act" data-cmt-replyto="' + c.id + '">回复</button>' +
            '<button class="dyc-like' + (c.liked ? ' on' : '') + '" data-cmt-like="' + c.id + '">' + I.heart +
              '<span>' + num(c.likes + (c.liked ? 1 : 0)) + '</span></button>' +
          '</div>' +
        '</div>' + byAuthor + subs + del +
      '</div>' +
    '</div>';
  }

  function renderComments(pid) {
    var host = document.getElementById('dy-comments');
    var p = postOf(pid);
    if (!host || !p) return;
    var old = document.getElementById('dyc-input');
    if (old) cmtDraft = old.value;
    var oldList = document.getElementById('dyc-list');
    var keepTop = oldList ? oldList.scrollTop : 0;
    cmtPid = pid;
    var list = commentsOf(p);
    var rows = list.map(cmtRow).join('');
    if (!list.length) rows = '<div class="dyc-empty">还没有评论，说两句吧</div>';
    else if (list.length < (p.cmts || 0)) rows += '<div class="dyc-more" data-toast="评论翻页下一版开">查看全部 ' + num(p.cmts) + ' 条评论</div>';
    host.innerHTML =
      '<div class="dyc-mask" data-cmt-close="1"></div>' +
      '<div class="dyc-sheet">' +
        '<div class="dyc-head"><span class="dyc-count">' + num(p.cmts) + ' 条评论</span>' +
          '<button class="dyc-x" data-cmt-close="1" aria-label="关闭">✕</button></div>' +
        '<div class="dyc-list" id="dyc-list">' + rows + '</div>' +
        '<div class="dyc-pend" id="dyc-pend"><span>正在回复 <b></b></span><button data-cmt-cancel="1">取消</button></div>' +
        '<div class="dyc-foot">' +
          '<input id="dyc-input" class="dyc-input" maxlength="60" placeholder="说点什么…">' +
          '<button class="dyc-send" data-cmt-send="1">发</button>' +
        '</div>' +
      '</div>';
    host.classList.add('on');
    var inp = document.getElementById('dyc-input');
    if (inp && cmtDraft) inp.value = cmtDraft;
    applyPend();
    var nl = document.getElementById('dyc-list');
    if (nl) nl.scrollTop = cmtJumpTop ? 0 : keepTop;
    cmtJumpTop = false;
  }

  function applyPend() {
    var pend = document.getElementById('dyc-pend');
    var inp = document.getElementById('dyc-input');
    var on = !!cmtReply;
    if (pend) {
      pend.classList.toggle('on', on);
      var b = pend.querySelector('b');
      if (b) b.textContent = on ? '@' + cmtReply.to : '';
    }
    if (inp) inp.setAttribute('placeholder', on ? '回复 @' + cmtReply.to + '…' : '说点什么…');
  }

  function startReply(cid, rid) {
    var p = postOf(cmtPid);
    if (!p) return;
    var list = commentsOf(p);
    var hit = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id !== cid) continue;
      var to = list[i].u;
      var rs = list[i].replies || [];
      if (rid) {
        for (var j = 0; j < rs.length; j++) if (rs[j].id === rid) { to = rs[j].u; break; }
      }
      hit = { cid: cid, rid: rid || '', to: to };
      break;
    }
    if (!hit) return;
    cmtReply = hit;
    cmtDel = null;
    applyPend();
    var inp = document.getElementById('dyc-input');
    if (inp) inp.focus();
  }

  function cancelReply() {
    cmtReply = null;
    cmtDel = null;
    applyPend();
    var inp = document.getElementById('dyc-input');
    if (inp) inp.focus();
  }

  function syncCmtCount(p) {
    var span = document.querySelector('#dy-detail [data-detail-cmt] span');
    if (span && curView === 'detail') span.textContent = num(p.cmts);
    var btn = document.querySelector('#dy-feed [data-open-cmt="' + p.id + '"] span');
    if (btn) btn.textContent = num(p.cmts);
  }

  function roleCmtBack(p, c, to) {
    var pid = p.id;
    setTimeout(function () {
      var host = document.getElementById('dy-comments');
      if (!host || !host.classList.contains('on') || cmtPid !== pid) return;
      if (!c.replies) c.replies = [];
      c.replies.push({ id: 'r' + Date.now().toString(36), u: to || c.u, text: rndOf(REP_BACK), time: '刚刚', ip: '', mine: false });
      p.cmts = (p.cmts || 0) + 1;
      save();
      renderComments(pid);
      syncCmtCount(p);
    }, 1200);
  }

  function sendComment() {
    var inp = document.getElementById('dyc-input');
    if (!inp) return;
    var txt = String(inp.value || '').trim();
    if (!txt) { toast(cmtReply ? '回复还空着' : '说点什么再发'); return; }
    var p = postOf(cmtPid);
    if (!p) return;
    var list = commentsOf(p);
    var wasReply = !!cmtReply;
    var to = wasReply ? cmtReply.to : '';
    var cid = wasReply ? cmtReply.cid : '';
    var row = { id: 'r' + Date.now().toString(36), u: meName(), text: txt, time: '刚刚', ip: '', mine: true };
    var target = null;
    if (wasReply) {
      for (var i = 0; i < list.length; i++) if (list[i].id === cid) { target = list[i]; break; }
    }
    if (target) {
      if (!target.replies) target.replies = [];
      row.to = to;
      target.replies.push(row);
      roleCmtBack(p, target, to);
    } else {
      list.unshift(row);
      cmtJumpTop = true;
    }
    p.cmts = (p.cmts || 0) + 1;
    cmtReply = null;
    cmtDel = null;
    cmtDraft = '';
    inp.value = '';
    save();
    renderComments(cmtPid);
    syncCmtCount(p);
    toast(target ? '回复已发出' : '评论已发出');
  }

  function delComment(cid, rid) {
    var p = postOf(cmtPid);
    if (!p) return;
    var list = commentsOf(p);
    var cutN = 0;
    if (rid) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].id !== cid) continue;
        var rs = list[i].replies || [];
        for (var j = 0; j < rs.length; j++) if (rs[j].id === rid) { rs.splice(j, 1); cutN = 1; break; }
        break;
      }
    } else {
      for (var k = 0; k < list.length; k++) {
        if (list[k].id === cid) { cutN = 1 + ((list[k].replies || []).length); list.splice(k, 1); break; }
      }
    }
    if (!cutN) return;
    cmtDel = null;
    cmtReply = null;
    p.cmts = Math.max(list.length, (p.cmts || 0) - cutN);
    save();
    renderComments(p.id);
    syncCmtCount(p);
    toast('已删除');
  }

  function openComments(pid) {
    if (!postOf(pid)) return;
    renderComments(pid);
  }

  function closeComments() {
    var host = document.getElementById('dy-comments');
    if (!host) return;
    host.classList.remove('on');
    host.innerHTML = '';
    cmtReply = null;
    cmtDel = null;
    cmtDraft = '';
    cmtOpen = {};
  }

  function toggleCmtLike(cid) {
    var p = postOf(cmtPid);
    if (!p) return;
    var list = commentsOf(p);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === cid) { list[i].liked = !list[i].liked; break; }
    }
    save();
    renderComments(cmtPid);
  }

  /* ---------------- toast ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('dy-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dy-toast';
      el.className = 'dy-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 1600);
  }

  /* ---------------- 外观主题：浅色 / 深色 / 跟随系统 ---------------- */
  function themeVal() {
    var t = S.theme || 'light';
    if (t === 'auto') {
      try {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
      } catch (e) {}
      return 'light';
    }
    return t === 'dark' ? 'dark' : 'light';
  }
  function darkOn() { return themeVal() === 'dark'; }

  function applyTheme() {
    var app = document.querySelector('#page-douyin .dy-app');
    if (app) app.classList.toggle('dk', darkOn());
    var btm = document.getElementById('dy-bottom');
    var cv = (typeof curView === 'string' && curView) ? curView : 'home';
    if (btm) btm.classList.toggle('dy-btm-dark', cv === 'home' || darkOn());
    setThemeColor(cv);
  }

  function setTheme(t) {
    S.theme = (t === 'dark' || t === 'auto') ? t : 'light';
    save();
    applyTheme();
    renderSet();
  }

  /* ---------------- 设置页 ---------------- */
  var setFrom = 'profile';

  function openSet(from) {
    setFrom = from || curView || 'profile';
    renderSet();
    switchView('set');
    var host = document.getElementById('dy-set');
    if (host) host.scrollTop = 0;
  }

  function renderSet() {
    var host = document.getElementById('dy-set');
    if (!host) return;
    var t = S.theme || 'light';
    var opts = [
      ['light', '浅色'],
      ['dark', '深色'],
      ['auto', '跟随系统']
    ];
    var rows = opts.map(function (o) {
      return '<button class="set-row' + (t === o[0] ? ' on' : '') + '" data-dy-theme="' + o[0] + '">' +
        '<span class="set-lab">' + o[1] + '</span>' +
        '<i>' + (t === o[0] ? '<b class="set-tick">✓</b>' : '') + '</i>' +
      '</button>';
    }).join('');
    host.innerHTML =
      '<div class="dy-pbar"><button class="dy-back" data-set-back="1">' + I.back + '</button>' +
        '<div class="dy-pname">设置</div><span class="dy-pico"></span></div>' +
      '<div class="set-body">' +
        '<div class="set-cap">外观</div>' +
        '<div class="set-card">' + rows + '</div>' +
        '<div class="set-note">深色模式跟真抖音一样在这里调，视频流那几页本来就是黑底，不受影响。</div>' +
        '<div class="set-cap">角色配乐</div>' +
        '<div class="set-card">' +
          '<button class="set-row" data-open-pool="1"><span class="set-lab">配乐库</span><i>' + ((S.pool || []).length ? (S.pool.length + ' 首 ›') : '还没加歌 ›') + '</i></button>' +
        '</div>' +
        '<div class="set-note">给角色准备一个自己的歌单：每首歌打上情绪标签，他发作品时按当时的情绪从这里挑。</div>' +
        '<div class="set-cap">他自己发作品</div>' +
        '<div class="set-card">' +
          '<button class="set-row" data-role-auto="1"><span class="set-lab">让他自己发</span><i>' + (S.auto && S.auto.on ? '开 ›' : '关 ›') + '</i></button>' +
          '<button class="set-row" data-role-every="1"><span class="set-lab">多久发一条</span><i>' + ((S.auto && S.auto.every) || 30) + ' 分钟 ›</i></button>' +
          '<button class="set-row" data-role-now="1"><span class="set-lab">现在让他发一条</span><i>›</i></button>' +
        '</div>' +
        '<div class="set-note">他自己会按当时的情绪配画面、写文案，再从配乐库里挑一首对得上的歌；库里没有对得上的就用原声。</div>' +
        '<div class="set-cap">内容</div>' +
        '<div class="set-card">' +
          '<div class="set-row" data-toast="生成作品画面：下一版接生图"><span class="set-lab">生成作品画面</span><i>关闭 ›</i></div>' +
          '<div class="set-row" data-toast="每条作品画面数：下一版开"><span class="set-lab">每条作品画面数</span><i>1 张 ›</i></div>' +
          '<div class="set-row" data-toast="视频生成 API：下一版接入"><span class="set-lab">视频生成 API</span><i>未接入 ›</i></div>' +
        '</div>' +
        '<div class="set-cap">关于</div>' +
        '<div class="set-card"><div class="set-row"><span class="set-lab">版本</span><i>' + esc(window.__BUILD__ || '—') + '</i></div></div>' +
      '</div>';
  }

  /* ---------------- 侧边栏抽屉 ---------------- */
  var DW_ITEMS = ['我的钱包', '我的订单', '观看历史', '离线模式', '设置', '帮助与客服'];

  function renderDrawer() {
    var u = document.getElementById('dy-dw-user');
    if (u) {
      var me = accOf('me');
      var st = me.avatar ? ("background-image:url('" + me.avatar + "');background-size:cover;background-position:center;background-repeat:no-repeat") : '';
      var cls = me.avatar ? '' : ' dy-ava-ph';
      u.innerHTML = '<div class="dy-dw-ava' + cls + '" style="' + st + '"></div>' +
        '<div class="dy-dw-txt"><b>' + esc(me.name) + '</b><span>音符号 ' + esc(me.handle) + '</span></div>' +
        '<div class="dy-dw-num"><b>' + num(me.follows) + '</b><i>关注</i></div>' +
        '<div class="dy-dw-num"><b>' + num(me.fans) + '</b><i>粉丝</i></div>';
    }
    var l = document.getElementById('dy-dw-list');
    if (l) {
      l.innerHTML = DW_ITEMS.map(function (t) {
        if (t === '设置') return '<button class="dy-dw-item" data-dw-set="1"><span>设置</span><i>›</i></button>';
        return '<button class="dy-dw-item" data-toast="' + t + '下一版开"><span>' + t + '</span><i>›</i></button>';
      }).join('');
    }
  }

  function openDrawer(on) {
    var d = document.getElementById('dy-drawer');
    var m = document.getElementById('dy-mask');
    if (!d || !m) return;
    d.classList.toggle('on', !!on);
    m.classList.toggle('on', !!on);
  }

  function backToDesktop() {
    stopPostMusic();
    closeSongs();
    openDrawer(false);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', '#15171b');
    if (typeof window.openPage === 'function') { window.openPage('page-home'); return; }
    var p = document.getElementById('page-douyin');
    if (p) p.style.display = 'none';
  }

  /* ---------------- 渲染 ---------------- */
  function render() {
    renderHome();
    renderDrawer();
    renderPub();
    openDrawer(false);
    renderMsg();
    renderFriend();
    if (curView === 'profile') renderProfile(curAcc, document.getElementById('dy-profile').getAttribute('data-tab') || 'works');
    switchView(curView);
  }

  function boot() {
    var root = document.getElementById('page-douyin');
    if (!root) return;
    S = load();
    applyTheme();

    if (!booted) {
      booted = true;
      root.addEventListener('click', onClick);

      loadMedia();

      var fileInput = document.getElementById('dy-file');
      if (fileInput) {
        fileInput.addEventListener('change', function () {
          var f = fileInput.files && fileInput.files[0];
          fileInput.value = '';
          if (!f) return;
          toast('正在处理图片…');
          shrink(f, function (url) {
            if (!url) { toast('这张读不了，换一张'); return; }
            addImg(url);
            toast('已放入作品');
          });
        });
      }

      var avaInput = document.getElementById('dy-avafile');
      if (avaInput) {
        avaInput.addEventListener('change', function () {
          var af = avaInput.files && avaInput.files[0];
          avaInput.value = '';
          if (!af) return;
          toast('正在处理图片…');
          shrink(af, function (url) {
            if (!url) { toast('这张读不了，换一张'); return; }
            pickAva(url);
          });
        });
      }

      root.addEventListener('input', function (e) {
        var t = e.target;
        if (t && t.id === 'dy-desc') pubDraft = t.value;
        if (t && t.id === 'ed-name') { var nc = document.getElementById('ed-ncount'); if (nc) nc.textContent = String(t.value || '').length; }
        if (t && t.id === 'ed-bio') { var bc = document.getElementById('ed-bcount'); if (bc) bc.textContent = String(t.value || '').length; }
        if (t && t.id === 'se-kw') {
          seKw = t.value;
          if (seTimer) clearTimeout(seTimer);
          seTimer = setTimeout(renderSearchBody, 260);
        }
      });
      setInterval(checkAuto, 60000);
      if (!localStorage.getItem('momo_douyin_hint_desk')) {
        try { localStorage.setItem('momo_douyin_hint_desk', '1'); } catch (e) {}
        setTimeout(function () {
          var tip = document.getElementById('dy-tip');
          if (!tip) return;
          tip.classList.add('on');
          setTimeout(function () { tip.classList.remove('on'); }, 3200);
        }, 700);
      }
      /* 首页流首次进入记一条足迹 */
      var feed = document.getElementById('dy-feed');
      if (feed) {
        feed.addEventListener('scroll', function () {
          if (feed._t) clearTimeout(feed._t);
          feed._t = setTimeout(function () {
            var idx = Math.round(feed.scrollTop / (feed.clientHeight || 1));
            var p = S.posts[idx];
            if (!p) return;
            S.history = [p.id].concat((S.history || []).filter(function (x) { return x !== p.id; })).slice(0, 24);
            save();
          }, 400);
        });
      }
    }
    refreshTimes();
    checkAuto();
    render();
  }

  function onClick(e) {
    var t = e.target;
    var el = t.closest ? t.closest('[data-like],[data-save],[data-share],[data-follow],[data-follow-acc],[data-open],[data-cell],[data-slide],[data-btab],[data-back],[data-toast],[data-ftab],[data-ptab],[data-drawer],[data-dw-close],[data-dw-home],[data-pub],[data-pub-close],[data-pub-sel],[data-pub-next],[data-pub-idx],[data-pub-cover],[data-pub-del],[data-pub-upload],[data-pub-tag],[data-pub-go],[data-pub2-pick],[data-pub2-tab],[data-pub2-hash],[data-pub2-at],[data-pub2-atone],[data-pub2-ai],[data-pub2-who],[data-detail-close],[data-detail-more],[data-detail-cmt],[data-open-cmt],[data-cmt-close],[data-cmt-send],[data-cmt-like],[data-cmt-replyto],[data-cmt-cancel],[data-cmt-del],[data-cmt-delok],[data-cmt-delno],[data-cmt-expand],[data-cmt-fold],[data-im],[data-im-close],[data-im-send],[data-im-more],[data-dw-set],[data-set-back],[data-dy-theme],[data-music-pid],[data-pub-music],[data-pub-mv],[data-song-close],[data-song-go],[data-song-tab],[data-song-try],[data-song-pick],[data-song-clear],[data-seg-close],[data-seg-use],[data-seg-play],[data-seg-whole],[data-open-pool],[data-pool-back],[data-pool-add],[data-pool-mood],[data-pool-del],[data-role-auto],[data-role-every],[data-role-now],[data-open-search],[data-se-back],[data-se-go],[data-se-hist],[data-se-tag],[data-notis],[data-noti-tab],[data-noti-back],[data-noti-row],[data-prof-back],[data-sh-close],[data-sh-send],[data-sh-copy],[data-sh-save],[data-sh-no],[data-ed-open],[data-ed-cancel],[data-ed-save],[data-ed-sync],[data-ed-ava],[data-ap-close],[data-ap-pick],[data-ap-up]') : null;
    if (!el) return;
    e.stopPropagation();

    if (el.hasAttribute('data-toast')) { toast(el.getAttribute('data-toast')); return; }

    if (el.hasAttribute('data-drawer')) { renderDrawer(); openDrawer(true); return; }
    if (el.hasAttribute('data-dw-close')) { openDrawer(false); return; }
    if (el.hasAttribute('data-dw-home')) { backToDesktop(); return; }
    if (el.hasAttribute('data-dw-set')) { openDrawer(false); openSet('profile'); return; }
    if (el.hasAttribute('data-set-back')) { switchView(setFrom === 'set' ? 'profile' : setFrom); return; }
    if (el.hasAttribute('data-dy-theme')) { setTheme(el.getAttribute('data-dy-theme')); return; }

    if (el.hasAttribute('data-open-search')) { openSearch(curView); return; }

    if (el.hasAttribute('data-notis')) { openNotis(el.getAttribute('data-notis')); return; }
    if (el.hasAttribute('data-noti-tab')) { notiTab = el.getAttribute('data-noti-tab'); renderNotis(); return; }
    if (el.hasAttribute('data-noti-back')) { switchView('msg'); renderMsg(); return; }
    if (el.hasAttribute('data-prof-back')) { renderNotis(); switchView('notis'); return; }
    if (el.hasAttribute('data-sh-close')) { closeShare(); return; }
    if (el.hasAttribute('data-sh-send')) { shareTo(el.getAttribute('data-sh-send')); return; }
    if (el.hasAttribute('data-sh-copy')) {
      var sp = postOf(shPid);
      if (!sp) return;
      copyText(shareLink(sp.id), function (ok) { toast(ok ? '链接已复制' : '复制不了，长按文案也能存'); });
      return;
    }
    if (el.hasAttribute('data-sh-save')) { toast('保存图片下一版开'); return; }
    if (el.hasAttribute('data-sh-no')) { closeShare(); toast('收到，这条少给你推'); return; }

    if (el.hasAttribute('data-noti-row')) {
      var npid = el.getAttribute('data-noti-pid');
      var nfrom = el.getAttribute('data-noti-from');
      if (npid && postOf(npid)) { openDetail(npid, 'notis'); return; }
      if (nfrom) { renderProfile(nfrom, 'works', 'notis'); switchView('profile'); return; }
      return;
    }
    if (el.hasAttribute('data-se-back')) { switchView(seFrom); return; }
    if (el.hasAttribute('data-se-go')) {
      histAdd(seKw);
      var si = document.getElementById('se-kw');
      if (si) si.blur();
      renderSearchBody();
      return;
    }
    if (el.hasAttribute('data-se-hist')) { histAdd(el.getAttribute('data-se-hist')); setSeKw(el.getAttribute('data-se-hist')); return; }
    if (el.hasAttribute('data-se-tag')) {
      var st = el.getAttribute('data-se-tag');
      if (curView !== 'search') { openSearch(curView, st); return; }
      histAdd(st);
      setSeKw(st);
      return;
    }

    if (el.hasAttribute('data-music-pid')) { playPostMusic(el.getAttribute('data-music-pid')); return; }
    if (el.hasAttribute('data-pub-music')) { openSongs('pub'); return; }
    if (el.hasAttribute('data-pub-mv')) {
      if (el.getAttribute('data-pub-mv') === '1') autoPickSong();
      else { pubMvState = 'skip'; renderPub(); toast('这次不动音乐，你自己选'); }
      return;
    }
    if (el.hasAttribute('data-open-pool')) { openPool('set'); return; }
    if (el.hasAttribute('data-pool-back')) { switchView(poolFrom); renderSet(); return; }
    if (el.hasAttribute('data-pool-add')) { openSongs('pool'); return; }
    if (el.hasAttribute('data-pool-mood')) {
      var onM = poolMood(el.getAttribute('data-pool-song'), el.getAttribute('data-pool-mood'));
      el.classList.toggle('on', onM);
      return;
    }
    if (el.hasAttribute('data-pool-del')) { poolDel(el.getAttribute('data-pool-del')); return; }
    if (el.hasAttribute('data-role-auto')) {
      if (!S.auto) S.auto = { on: false, every: 30, last: 0, lastMood: '' };
      S.auto.on = !S.auto.on;
      S.auto.last = S.auto.on ? Date.now() : 0;
      save();
      renderSet();
      if (S.auto.on) {
        var np = rolePost('open');
        toast('已开：@' + accOf('role').name + ' 发了一条 · ' + (np.song ? '配乐 ' + np.song.name : '原声'));
      } else toast('已关：他不再自己发');
      return;
    }
    if (el.hasAttribute('data-role-every')) {
      if (!S.auto) S.auto = { on: false, every: 30, last: 0, lastMood: '' };
      var evs = [10, 30, 60, 120];
      var i0 = evs.indexOf(S.auto.every);
      S.auto.every = evs[(i0 + 1) % evs.length];
      save();
      renderSet();
      toast('改成每 ' + S.auto.every + ' 分钟一条');
      return;
    }
    if (el.hasAttribute('data-role-now')) {
      var mp = rolePost('manual');
      toast('@' + accOf('role').name + ' 发了一条：' + (mp.song ? '配乐 ' + mp.song.name : '原声'));
      switchView('friend');
      return;
    }
    if (el.hasAttribute('data-song-close')) { closeSongs(); return; }
    if (el.hasAttribute('data-song-clear')) { pubSong = null; closeSongs(); renderPub(); toast('改回原声'); return; }
    if (el.hasAttribute('data-song-go')) {
      var kwInp = document.getElementById('song-kw');
      doSearch(kwInp ? kwInp.value.trim() : '');
      return;
    }
    if (el.hasAttribute('data-song-tab')) {
      var tb = el.getAttribute('data-song-tab');
      if (tb === 'pl') {
        if (plLoaded && plList.length) {
          sTab = 'pl'; sErr = '';
          sList = plList.map(function (p) { return { id: 'PL' + p.id, name: p.name, artist: (p.count || 0) + ' 首', cover: p.cover || '', fee: 0, pl: true }; });
          renderSongs(false);
        } else loadPlaylists();
      } else {
        sErr = '';
        if (sFrom === 'rec' && sList.length) { sTab = 'rec'; renderSongs(false); }
        else loadRec();
      }
      return;
    }
    if (el.hasAttribute('data-song-try')) { trySong(el.getAttribute('data-song-try')); return; }
    if (el.hasAttribute('data-seg-close')) { closeSongs(); return; }
    if (el.hasAttribute('data-seg-use')) { useSongSeg(); return; }
    if (el.hasAttribute('data-seg-play')) { toggleSegPlay(); return; }
    if (el.hasAttribute('data-seg-whole')) { useSongWhole(); return; }
    if (el.hasAttribute('data-song-pick')) { pubMvState = 'done'; pickSongRow(el.getAttribute('data-song-pick')); return; }

    if (el.hasAttribute('data-ed-open')) { openEdit(); return; }
    if (el.hasAttribute('data-ed-cancel')) { cancelEdit(); return; }
    if (el.hasAttribute('data-ed-save')) { saveEdit(); return; }
    if (el.hasAttribute('data-ed-sync')) { syncMeName(); return; }
    if (el.hasAttribute('data-ed-ava')) { openAvaPick(); return; }
    if (el.hasAttribute('data-ap-close')) { closeAvaPick(); return; }
    if (el.hasAttribute('data-ap-pick')) { pickAva(el.getAttribute('data-ap-pick')); return; }
    if (el.hasAttribute('data-ap-up')) {
      var avf = document.getElementById('dy-avafile');
      if (avf) avf.click(); else toast('这台机器传不了图');
      return;
    }

    if (el.hasAttribute('data-pub')) { openPub(); return; }
    if (el.hasAttribute('data-pub-close')) { closePub(); return; }
    if (el.hasAttribute('data-pub-sel')) { toggleSel(el.getAttribute('data-pub-sel')); return; }
    if (el.hasAttribute('data-pub-next')) { goEdit(); return; }
    if (el.hasAttribute('data-pub-idx')) { pubIdx = parseInt(el.getAttribute('data-pub-idx'), 10) || 0; renderPub(); return; }
    if (el.hasAttribute('data-pub-cover')) { setCover(); return; }
    if (el.hasAttribute('data-pub-del')) { delImg(el.getAttribute('data-pub-del')); return; }
    if (el.hasAttribute('data-pub-upload')) {
      var fi = document.getElementById('dy-file');
      if (fi) fi.click(); else toast('这台机器传不了图');
      return;
    }
    if (el.hasAttribute('data-pub-tag')) { addTag(el.getAttribute('data-pub-tag')); return; }
    if (el.hasAttribute('data-pub-go')) { publishNow(); return; }
    if (el.hasAttribute('data-pub2-pick')) { pubMode = 'pick'; renderPub(); return; }
    if (el.hasAttribute('data-pub2-tab')) {
      var tb = el.getAttribute('data-pub2-tab');
      if (tb === 'daily') { toast('日常发下一版开，先用作品'); return; }
      pubTab = tb; renderPub(); return;
    }
    if (el.hasAttribute('data-pub2-hash')) { pubChip = (pubChip === 'hash' ? '' : 'hash'); renderPub(); return; }
    if (el.hasAttribute('data-pub2-at')) { pubChip = (pubChip === 'at' ? '' : 'at'); renderPub(); return; }
    if (el.hasAttribute('data-pub2-atone')) { pubChip = ''; pubAppend('@' + el.getAttribute('data-pub2-atone')); return; }
    if (el.hasAttribute('data-pub2-ai')) { toast('接生图线路下一版开'); return; }
    if (el.hasAttribute('data-pub2-who')) {
      pubPrivacy = (pubPrivacy === 'private' ? 'public' : 'private');
      renderPub(); toast(pubPrivacy === 'private' ? '这条只有你自己能看到' : '公开可见'); return;
    }

    if (el.hasAttribute('data-follow-acc')) {
      var fa = el.getAttribute('data-follow-acc');
      S.follow[fa] = !S.follow[fa];
      if (!S.follow[fa]) delete S.follow[fa];
      save();
      var hh = document.getElementById('dy-profile');
      renderProfile(hh.getAttribute('data-acc') || 'me', hh.getAttribute('data-tab') || 'works');
      if (curView === 'search') renderSearchBody();
      toast(S.follow[fa] ? '已关注' : '已取消关注');
      return;
    }

    if (el.hasAttribute('data-back')) { switchView('home'); return; }

    if (el.hasAttribute('data-like')) {
      var pid = el.getAttribute('data-like');
      S.liked[pid] = !S.liked[pid];
      if (!S.liked[pid]) delete S.liked[pid];
      save();
      var p = postOf(pid);
      el.classList.toggle('liked', !!S.liked[pid]);
      el.classList.add('pop');
      setTimeout(function () { el.classList.remove('pop'); }, 360);
      var sp = el.querySelector('span');
      if (sp && p) sp.textContent = num(likeCount(p));
      return;
    }

    if (el.hasAttribute('data-save')) {
      var sid = el.getAttribute('data-save');
      S.saved[sid] = !S.saved[sid];
      if (!S.saved[sid]) delete S.saved[sid];
      save();
      el.classList.toggle('saved', !!S.saved[sid]);
      el.classList.add('pop');
      setTimeout(function () { el.classList.remove('pop'); }, 360);
      toast(S.saved[sid] ? '已收藏' : '已取消收藏');
      return;
    }

    if (el.hasAttribute('data-share')) { openShare(el.getAttribute('data-share')); return; }

    if (el.hasAttribute('data-follow')) {
      var fid = el.getAttribute('data-follow');
      S.follow[fid] = !S.follow[fid];
      if (!S.follow[fid]) delete S.follow[fid];
      save();
      var on = !!S.follow[fid];
      el.classList.toggle('followed', on);
      el.textContent = on ? '✓' : '+';
      toast(on ? '已关注' : '已取消关注');
      return;
    }

    if (el.hasAttribute('data-open')) {
      renderProfile(el.getAttribute('data-open'), 'works');
      switchView('profile');
      return;
    }

    if (el.hasAttribute('data-ptab')) {
      var host = document.getElementById('dy-profile');
      var acc = host.getAttribute('data-acc');
      var tb = el.getAttribute('data-ptab');
      renderProfile(acc, tb);
      return;
    }

    if (el.hasAttribute('data-slide')) {
      /* 点画面＝暂停/继续，别跳去详情页 */
      toggleSlidePause(el.getAttribute('data-slide'));
      return;
    }

    if (el.hasAttribute('data-cell')) {
      /* 真抖音点作品格是进作品详情，不是跳回推荐流 */
      openDetail(el.getAttribute('data-cell'), curView);
      return;
    }

    if (el.hasAttribute('data-detail-close')) {
      closeDetail();
      return;
    }

    if (el.hasAttribute('data-detail-more')) {
      toast('举报 / 不感兴趣下一版开');
      return;
    }

    if (el.hasAttribute('data-detail-cmt') || el.hasAttribute('data-open-cmt')) {
      var cpid = el.getAttribute('data-open-cmt') || detailPid;
      openComments(cpid);
      return;
    }

    if (el.hasAttribute('data-cmt-close')) { closeComments(); return; }
    if (el.hasAttribute('data-cmt-send')) { sendComment(); return; }
    if (el.hasAttribute('data-cmt-like')) { toggleCmtLike(el.getAttribute('data-cmt-like')); return; }
    if (el.hasAttribute('data-cmt-replyto')) { startReply(el.getAttribute('data-cmt-replyto'), el.getAttribute('data-cmt-rid') || ''); return; }
    if (el.hasAttribute('data-cmt-cancel')) { cancelReply(); return; }
    if (el.hasAttribute('data-cmt-del')) { cmtDel = { cid: el.getAttribute('data-cmt-del'), rid: el.getAttribute('data-cmt-rid') || '' }; renderComments(cmtPid); return; }
    if (el.hasAttribute('data-cmt-delok')) { delComment(el.getAttribute('data-cmt-delok'), el.getAttribute('data-cmt-rid') || ''); return; }
    if (el.hasAttribute('data-cmt-delno')) { cmtDel = null; renderComments(cmtPid); return; }
    if (el.hasAttribute('data-cmt-expand')) { cmtOpen[el.getAttribute('data-cmt-expand')] = true; renderComments(cmtPid); return; }
    if (el.hasAttribute('data-cmt-fold')) { delete cmtOpen[el.getAttribute('data-cmt-fold')]; renderComments(cmtPid); return; }

    if (el.hasAttribute('data-im')) { openIM(el.getAttribute('data-im')); return; }
    if (el.hasAttribute('data-im-close')) { closeIM(); return; }
    if (el.hasAttribute('data-im-more')) { toast('会话设置下一版开'); return; }
    if (el.hasAttribute('data-im-send')) { sendIM(); return; }

    if (el.hasAttribute('data-btab')) {
      var b = el.getAttribute('data-btab');
      if (b === 'me') { renderProfile('me', 'works'); switchView('profile'); return; }
      if (b === 'msg') { switchView('msg'); return; }
      if (b === 'friend') { switchView('friend'); return; }
      switchView('home');
      return;
    }

    if (el.hasAttribute('data-ftab')) {
      var f = el.getAttribute('data-ftab');
      var all = document.querySelectorAll('#page-douyin .dy-tab');
      for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i] === el);
      if (f !== 'rec' && f !== 'follow') toast('这个频道下一版开');
      if (f === 'follow') toast('关注的人还没发新作品');
      return;
    }
  }

  window.renderDouyinApp = function () {
    try { boot(); } catch (e) { console.warn('[douyin]', e); }
  };

  /* ==========================================================================
     对外接口：下一版接「生图模型」和「角色自己发作品」都从这里进
     - douyin.pool()               本地素材池（给生图当参考图/兜底用）
     - douyin.setPostImage(id,url) 生图回来后回填某条作品的画面
     - douyin.addPost({...})       新增一条作品（角色发作品走这里）
     - douyin.setAvatar(accId,url) 换头像
     - douyin.state()              读当前数据（只读，别直接改）
     - douyin.reset()              清掉本地数据，回到预置内容
     ========================================================================== */
  window.douyin = {
    setTheme: setTheme,
    setPostMusic: function (pid, song) {
      var p = postOf(pid);
      if (!p) return false;
      if (!song || !song.id) { p.song = null; p.music = '原声 - ' + accOf(p.acc).name; }
      else {
        p.song = { id: String(song.id), name: song.name || '', artist: song.artist || '', cover: song.cover || '' };
        p.music = p.song.name + (p.song.artist ? ' - ' + p.song.artist : '');
      }
      save();
      renderHome();
      return true;
    },
    playMusic: function (pid) { playPostMusic(pid); },
    nowPlaying: function () {
      return {
        pid: dyNowPid,
        playing: !!dyPlaying,
        t: dyAudio ? Number(dyAudio.currentTime || 0) : 0,
        src: dyAudio ? String(dyAudio.src || '').slice(0, 60) : ''
      };
    },
    stopMusic: function () { stopPostMusic(); },
    rolePost: function (why) { return rolePost(why || 'api'); },
    openSearch: function (kw) { openSearch(curView, kw || ''); },
    friend: function () { renderFriend(); switchView('friend'); },
    auto: function () { return S.auto || null; },
    notis: function (tab) { openNotis(tab || 'like'); },
    edit: function () { openEdit(); },
    share: function (pid) { openShare(pid); },
    closeShare: function () { closeShare(); },
    notisData: function () { return notiList(); },
    theme: themeVal,
    version: 1,
    pool: function () { return IMG.slice(); },
    state: function () { if (!S) S = load(); return S; },
    setPostImage: function (postId, url) {
      if (!S) S = load();
      var p = postOf(postId);
      if (!p || !url) return false;
      p.img = String(url);
      save();
      if (curView === 'home') renderHome();
      if (curView === 'profile') renderProfile(curAcc, document.getElementById('dy-profile').getAttribute('data-tab') || 'works');
      return true;
    },
    setAvatar: function (accId, url) {
      if (!S) S = load();
      var a = accOf(accId);
      if (!a || !url) return false;
      a.avatar = String(url);
      save();
      renderHome();
      if (curView === 'profile') renderProfile(curAcc, document.getElementById('dy-profile').getAttribute('data-tab') || 'works');
      return true;
    },
    addPost: function (o) {
      if (!S) S = load();
      o = o || {};
      var id = 'p' + Date.now().toString(36);
      var post = {
        id: id,
        acc: o.acc || 'role',
        img: (o.img != null ? o.img : 0),
        text: o.text || '',
        tags: o.tags || [],
        likes: o.likes || 0,
        cmts: o.cmts || 0,
        saves: o.saves || 0,
        shares: o.shares || 0,
        time: o.time || '刚刚',
        music: o.music || ('原声 - ' + (accOf(o.acc || 'role').name))
      };
      /* 外部塞整套图（角色发作品、生图回填都走这里） */
      if (o.imgs && o.imgs.length) {
        post.imgs = o.imgs.slice();
        post.coverIdx = 0;
        if (o.img == null) post.img = post.imgs[0];
      }
      S.posts.unshift(post);
      save();
      renderHome();
      return id;
    },
    /* 私信：外部（模型）往会话里塞一条对方的回话 */
    replyIM: function (sid, text) { return pushIM(sid, text); },
    chats: function () { return imList().map(function (c) { return { id: c.id, name: c.name, last: c.last, n: c.msgs.length }; }); },
    reset: function () {
      try { localStorage.removeItem(KEY); localStorage.removeItem(MEDIA_KEY); } catch (e) {}
      MEDIA = {};
      S = seed();
      save();
      renderHome();
      return true;
    }
  };
})();
