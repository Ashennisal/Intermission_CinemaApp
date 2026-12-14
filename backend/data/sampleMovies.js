// A small, varied catalog for local demos. Poster URLs point to artwork for the named films.
const poster = (path) => `https://image.tmdb.org/t/p/w500/${path}`;

module.exports = [
  { title: 'Dune: Part Two', genre: 'Action, Adventure, Drama, Sci-Fi, Science Fiction', duration: 166, posterUrl: poster('6izwz7rsy95ARzTR3poZ8H6c5pp.jpg'), backdropUrl: 'https://image.tmdb.org/t/p/w1280/o869RihWTdTyBcEZBjz0izvEsVf.jpg', description: 'Paul Atreides joins the Fremen and faces a choice that could change the fate of Arrakis.', isTrending: true },
  { title: 'The Wild Robot', genre: 'Adventure, Animation, Family, Sci-Fi, Science Fiction', duration: 102, posterUrl: poster('yDmkJXT146oHbhM2mNtqXhxRBNW.jpg'), backdropUrl: 'https://image.tmdb.org/t/p/w1280/qNcKmXXQq2XIP8Kjn9bYeHGshUq.jpg', description: 'A shipwrecked robot learns to survive on an island and forms an unexpected family.', isTrending: true },
  { title: 'Oppenheimer', genre: 'Biography, Drama, History', duration: 180, posterUrl: poster('mgjKNDzFINGvNFtHSqzfUZ4pk6Y.jpg'), description: 'A historical drama about the physicist who led the Manhattan Project.' },
  { title: 'Barbie', genre: 'Adventure, Comedy, Fantasy', duration: 114, posterUrl: poster('yBvoDlzpKx9HRk2Pcp8gc0E6SYP.jpg'), description: 'Barbie leaves her familiar world for a surprising journey of self-discovery.' },
  { title: 'The Batman', genre: 'Action, Crime, Mystery, Superhero, Thriller', duration: 176, posterUrl: poster('pOaKyhMwALpCTg07eQQu0SQCbL9.jpg'), backdropUrl: 'https://image.tmdb.org/t/p/w1280/b0PlSFdDwbyK0cf5RxwDpaOJQvQ.jpg', description: 'Batman follows a trail of clues left by a serial criminal in Gotham City.', isTrending: true },
  { title: 'Wicked', genre: 'Fantasy, Music, Musical, Romance', duration: 160, posterUrl: poster('exBqFnXUFMZkAGfcOv6GbIMg6iW.jpg'), description: 'Two students in Oz form an unlikely friendship that changes their lives.' },
  { title: '1917', genre: 'Action, Drama, History, Thriller, War', duration: 119, posterUrl: poster('iZf0KyrE25z1sage4SYFLCCrMi9.jpg'), description: 'Two soldiers race across dangerous territory to deliver an urgent message.' },
  { title: 'Ford v Ferrari', genre: 'Action, Biography, Drama, Sport', duration: 152, posterUrl: poster('dR1Ju50iudrOh3YgfwkAU1g2HZe.jpg'), description: 'A designer and driver work together to build a race car for Le Mans.' },
  { title: 'Free Solo', genre: 'Adventure, Documentary, Sport', duration: 100, posterUrl: 'https://m.media-amazon.com/images/M/MV5BMjE2MDIwMDU5Ml5BMl5BanBnXkFtZTgwMTkxNTgzNjM%40._V1_FMjpg_UX1000_.jpg', description: 'A documentary following climber Alex Honnold as he prepares for El Capitan.' },
  { title: 'High School Musical', genre: 'Comedy, Drama, Family, Music, Musical, Romance, TV Movie', duration: 98, posterUrl: poster('1DGmWZjUJPeKGFRHGCA6VPFUBML.jpg'), description: 'Two students discover a shared love of singing and audition for their school musical.' },
  { title: 'Get Out', genre: 'Horror, Mystery, Thriller', duration: 104, posterUrl: poster('tFXcEccSQMf3lfhfXKSU9iRBpa3.jpg'), description: 'A weekend visit to meet a partner’s family takes a disturbing turn.' },
  { title: 'La La Land', genre: 'Comedy, Drama, Music, Musical, Romance', duration: 128, posterUrl: poster('rm9uUn3oYtwEBdChFZiCxdjv391.jpg'), description: 'A musician and an aspiring actor pursue their dreams in Los Angeles.' },
  { title: 'No Country for Old Men', genre: 'Crime, Drama, Thriller, Western', duration: 122, posterUrl: 'https://image.pmgstatic.com/cache/resized/w663/files/images/film/posters/165/967/165967904_7fac2a.jpg', description: 'A chance discovery in the desert leads to a tense pursuit across Texas.' },
  { title: 'Creed III', genre: 'Drama, Sport', duration: 116, posterUrl: poster('tPTatTeZVQrowgVszpddfM4AdB1.jpg'), description: 'Adonis Creed faces a former friend who returns to challenge him in the ring.' },
  { title: 'My Octopus Teacher', genre: 'Documentary, Family', duration: 85, posterUrl: 'https://indika.tv/images/filmes7/Professor-polvo.jpg', description: 'A filmmaker builds a remarkable connection with an octopus in a kelp forest.' },
  { title: 'Everything Everywhere All at Once', genre: 'Action, Adventure, Comedy, Fantasy, Sci-Fi, Science Fiction', duration: 139, posterUrl: poster('u68AjlvlutfEIcpmbYpKcdi09ut.jpg'), description: 'An ordinary woman finds herself at the center of a wildly imaginative multiverse.' },
  { title: 'Coco', genre: 'Adventure, Animation, Family, Fantasy, Music, Musical', duration: 105, posterUrl: poster('zRNsdArSV783sYgIcCRhJHNZWoe.jpg'), description: 'A young musician journeys into the Land of the Dead to uncover his family history.' },
  { title: 'Dunkirk', genre: 'Action, Drama, History, Thriller, War', duration: 106, posterUrl: poster('bJjDuoXQwoKwf8Ikqw5fG93SccC.jpg'), description: 'Allied soldiers struggle to leave the beaches of Dunkirk during World War II.' },
  { title: 'Camp Rock', genre: 'Comedy, Drama, Family, Music, Musical, Romance, TV Movie', duration: 94, posterUrl: poster('f5xa02y1innYQ8VXhLKGZenj6e7.jpg'), description: 'A young singer finds her voice at a summer music camp.' },
  { title: 'True Grit', genre: 'Adventure, Drama, Western', duration: 110, posterUrl: poster('rxeRwN7dxHSLE0asOEIc1Q5Mcxy.jpg'), description: 'A determined teenager sets out across the frontier to find her father’s killer.' },
  { title: 'Spider-Man: Across the Spider-Verse', genre: 'Action, Adventure, Animation, Family, Sci-Fi, Science Fiction, Superhero', duration: 140, posterUrl: poster('8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg'), backdropUrl: 'https://image.tmdb.org/t/p/w1280/9xfDWXAUbFXQK585JvByT5pEAhe.jpg', description: 'Miles Morales travels across the multiverse and meets a team of Spider-People.', isTrending: true },
  { title: 'A Quiet Place: Day One', genre: 'Horror, Sci-Fi, Science Fiction, Thriller', duration: 99, posterUrl: poster('sc304P90gZ1l6laTn53hR571G9m.jpg'), description: 'A woman tries to survive the first day of an invasion in New York City.' },
  { title: 'Bohemian Rhapsody', genre: 'Biography, Drama, Music', duration: 134, posterUrl: poster('rxrRnl0pD4bEOh4xErdZuEkhr5s.jpg'), description: 'A music drama following Queen and its lead singer Freddie Mercury.' },
].map((movie, index) => ({
  ...movie,
  mediaType: 'movie',
  status: index < 15 ? 'Now Showing' : 'Coming Soon',
  isTrending: Boolean(movie.isTrending),
}));
