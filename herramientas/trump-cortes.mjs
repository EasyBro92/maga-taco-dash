// Las frases con su voz de verdad: de qué grabación sale cada una (31/10/2026).
// Lo usan trump-afinar.mjs y trump.mjs. Ver trump.mjs.
import fs from "node:fs";

// texto del juego → [grabación, palabras que dice (como las escribe whisper), cuál de las veces (0 = la primera, -1 = la última)]
export const CORTES = {
  "THIS IS FAKE NEWS!": ["fake_news_rusia", "this is fake news", 0],
  "RUSSIA IS FAKE NEWS!": ["fake_news_rusia", "russia is fake news", 0],
  "FAKE. PHONY. FAKE!": ["fake_news_cpac", "it's fake fony fake", 0],
  "IT'S A WITCH HUNT AND IT'S A DISGRACE!": ["very_sad_manafort", "it's a witch hunt and it's a disgrace", 0],
  "IT'S A VERY SAD THING.": ["very_sad_manafort", "it's a very sad thing", 0],
  "TREMENDOUS!": ["tremendous_trade", "tremendous", 0],
  "IT'S INCREDIBLE!": ["tremendous_trade", "it's incredible", 0],
  "THEY'RE VERY DISHONEST PEOPLE.": ["fake_news_cpac", "they're very dishonest people", 0],
  "THE ENEMY OF THE PEOPLE!": ["fake_news_cpac", "the enemy of the people", 0],
  "AMERICA FIRST!": ["investidura_2017", "america first", 0],
  "WE WILL MAKE AMERICA GREAT AGAIN!": ["investidura_2017", "we will make america great again", 0],
  "WINNING LIKE NEVER BEFORE!": ["investidura_2017", "winning like never before", 0],
  "WE WILL BRING BACK OUR JOBS!": ["investidura_2017", "we will bring back our jobs", 0],
  "WE WILL BRING BACK OUR BORDERS!": ["investidura_2017", "we will bring back our borders", 0],
  "BUY AMERICAN AND HIRE AMERICAN!": ["investidura_2017", "buy american and hire american", 0],
  "GOD BLESS AMERICA!": ["investidura_2017", "god bless america", 0],
  "WE WILL WIN!": ["cien_dias", "we will win", -1],
  "YOU WILL NEVER BE IGNORED AGAIN!": ["investidura_2017", "you will never be ignored again", 0],
  // 03/11: el grito del dragón. Sale de la cena de Estado con Xi Jinping (la Casa Blanca, 2026):
  // «between China… and the United States», la vez que lo dice despacio y con pausa (4:14).
  "CHINA!": ["cena_estado", "china", 1],
  // 04/12: muchas más (Isidro: «añade muchas más frases de trump mejor grabadas»).
  // Todas de dominio público, de Wikimedia Commons (vídeos de la Casa Blanca):
  //   sotu_2020             discurso del Estado de la Unión, 04/02/2020
  //   made_in_america       «Made in America is back» (la Casa Blanca)
  //   edad_dorada           «The Golden Age» (la Casa Blanca, con el discurso de investidura de 2025)
  //   liberacion_comienzo   «Liberation Day begins» (la Casa Blanca, 2025)
  //   liberacion_discurso   el discurso del Día de la Liberación, 02/04/2025 (la Casa Blanca)
  "THE GREAT AMERICAN COMEBACK!": ["sotu_2020", "the great american comeback", 0],
  "JOBS ARE BOOMING!": ["sotu_2020", "jobs are booming", 0],
  "INCOMES ARE SOARING!": ["sotu_2020", "incomes are soaring", 0],
  "CRIME IS FALLING!": ["sotu_2020", "crime is falling", 0],
  "AMERICA'S ENEMIES ARE ON THE RUN!": ["sotu_2020", "america's enemies are on the run", 0],
  "AMERICA'S FUTURE IS BLAZING BRIGHT!": ["sotu_2020", "america's future is blazing bright", 0],
  "THE YEARS OF ECONOMIC DECAY ARE OVER!": ["sotu_2020", "the years of economic decay are over", 0],
  "WE ARE NEVER, EVER GOING BACK!": ["sotu_2020", "we are never ever going back", 0],
  "OUR ECONOMY IS THE BEST IT HAS EVER BEEN!": ["sotu_2020", "our economy is the best it has ever been", 0],
  "OUR MILITARY IS COMPLETELY REBUILT!": ["sotu_2020", "our military is completely rebuilt", 0],
  "IT'S NOT EVEN CLOSE!": ["sotu_2020", "it's not even close", 0],
  "OUR BORDERS ARE SECURE!": ["sotu_2020", "our borders are secure", 0],
  "THIS COUNTRY IS OUR MASTERPIECE!": ["sotu_2020", "this country is our masterpiece", 0],
  "AMERICA IS THE PLACE WHERE ANYTHING CAN HAPPEN!": ["sotu_2020", "america is the place where anything can happen", 0],
  "THE AMERICAN ADVENTURE HAS ONLY JUST BEGUN!": ["sotu_2020", "the american adventure has only just begun", 0],
  "THE SUN IS STILL RISING!": ["sotu_2020", "the sun is still rising", 0],
  "THE BEST IS YET TO COME!": ["sotu_2020", "the best is yet to come", -1],
  "SOCIALISM DESTROYS NATIONS!": ["sotu_2020", "socialism destroys nations", 0],
  "MADE IN AMERICA IS BACK!": ["made_in_america", "made in america is back", 0],
  "THE FACT IS, WE'RE BACK!": ["made_in_america", "the fact is we're back", 0],
  "IN AMERICA, THE IMPOSSIBLE IS WHAT WE DO BEST!": ["edad_dorada", "in america the impossible is what we do best", 0],
  "THERE IS NOTHING WE CANNOT DO!": ["edad_dorada", "there is nothing we cannot do", 0],
  "NOTHING WILL STAND IN OUR WAY!": ["edad_dorada", "nothing will stand in our way", 0],
  "THE FUTURE IS OURS!": ["edad_dorada", "the future is ours", 0],
  "OUR GOLDEN AGE HAS JUST BEGUN!": ["edad_dorada", "our golden age has just begun", 0],
  "THE GOLDEN AGE OF AMERICA BEGINS RIGHT NOW!": ["liberacion_comienzo", "the golden age of america begins right now", 0],
  "WE'RE GOING TO RECLAIM OUR WEALTH!": ["liberacion_comienzo", "we're going to reclaim our wealth", 0],
  "MY FELLOW AMERICANS, THIS IS LIBERATION DAY!": ["liberacion_discurso", "my fellow americans this is liberation day", 0],
  "IT'S OUR DECLARATION OF ECONOMIC INDEPENDENCE!": ["liberacion_discurso", "it's our declaration of economic independence", 0],
  "MAKE AMERICA WEALTHY AGAIN!": ["liberacion_discurso", "make america wealthy again", 0],
  "IT IS NOT GOING TO HAPPEN ANYMORE!": ["liberacion_discurso", "it is not going to happen anymore", 0],
  "WE ARE FINALLY PUTTING AMERICA FIRST!": ["liberacion_discurso", "we are finally putting america first", 0],
  //   congreso_2025         discurso ante el Congreso, 04/03/2025 (la Casa Blanca)
  "AMERICA IS BACK!": ["congreso_2025", "america is back", 0],
  "WE ARE JUST GETTING STARTED!": ["congreso_2025", "we are just getting started", 0],
  "IT'S CALLED DRILL, BABY, DRILL!": ["congreso_2025", "it's called drill baby drill", 0],
  "THE AMERICAN DREAM IS UNSTOPPABLE!": ["congreso_2025", "the american dream is unstoppable", 0],
  "IT'S NEVER BEEN ANYTHING LIKE IT!": ["congreso_2025", "it's never been anything like it", 0],
  "TARIFFS. IT'S A BEAUTIFUL WORD, ISN'T IT?": ["congreso_2025", "tariffs it's a beautiful word isn't it", 0],
  "NOBODY GETS TREATED WORSE THAN I DO ONLINE. NOBODY.": ["congreso_2025", "nobody gets treated worse than i do online nobody", 0],
  "MAKE AMERICA AFFORDABLE AGAIN!": ["congreso_2025", "make america affordable again", 0],
  "THIS WILL BE OUR GREATEST ERA!": ["congreso_2025", "this will be our greatest era", 0],
  "APRIL 2ND, RECIPROCAL TARIFFS KICK IN!": ["congreso_2025", "april 2nd reciprocal tariffs kick in", 0],
  "TARIFFS ARE ABOUT MAKING AMERICA RICH AGAIN!": ["congreso_2025", "tariffs are about making america rich again", 0],
  "THE COMMON SENSE REVOLUTION!": ["congreso_2025", "the common sense revolution", 0],
  "WE ARE DRAINING THE SWAMP!": ["congreso_2025", "we are draining the swamp", 0],
  "THE GOLDEN AGE OF AMERICA HAS ONLY JUST BEGUN!": ["congreso_2025", "the golden age of america has only just begun", 0],
  //   09/12/2026, sus dos mandatos (Wikimedia Commons, dominio público):
  //   muro_2017            «Trump on building of wall to protect US border» (VOA, 24/02/2017)
  //   muro_2018            «The United States needs the security of the Wall on the Southern Border» (la Casa Blanca, 10/01/2018)
  //   phoenix_2017         «Trump in Phoenix, "Fake News doesn't get it"» (mitin del 22/08/2017; dominio público en Commons)
  //   gran_ley_2025        «IT'S CALLED THE ONE BIG BEAUTIFUL BILL» (la Casa Blanca, 13/06/2025)
  //   cupula_2025          «President Trump announces the 'Golden Dome'» (la Casa Blanca, 20/05/2025)
  //   acero_2025           «President Trump Doubles Steel Tariffs to 50%» (la Casa Blanca, 30/05/2025)
  //   investidura_2025     «President Donald Trump 2025 Inaugural Address» (20/01/2025)
  //   onu_2018             «President Trump Addresses the 73rd Session of the UN General Assembly» (25/09/2018)
  "WE'RE GONNA BUILD THE WALL. DON'T WORRY ABOUT IT.": ["muro_2017", "we're gonna build the wall don't worry about it", 0],
  "WAY, WAY, WAY AHEAD OF SCHEDULE!": ["muro_2017", "way way way ahead of schedule", 0],
  "THESE ARE BAD DUDES.": ["muro_2017", "these are bad dudes", 0],
  "ALL I'VE DONE IS KEEP MY PROMISE.": ["muro_2017", "all i've done is keep my promise", 0],
  "IT'S GOT TO INCLUDE THE WALL. WE NEED THE WALL FOR SECURITY!": ["muro_2018", "it's got to include the wall we need the wall for security", 0],
  "WE ARE ALL AMERICANS!": ["phoenix_2017", "we are all americans", 0],
  "NO DREAM BEYOND OUR REACH!": ["phoenix_2017", "no dream beyond our reach", 0],
  "THE FUTURE BELONGS TO US!": ["phoenix_2017", "the future belongs to us", 0],
  "THIS IS OUR MOMENT!": ["phoenix_2017", "this is our moment", 0],
  "IT'S CALLED THE ONE BIG BEAUTIFUL BILL!": ["gran_ley_2025", "it's called the one big beautiful bill", 0],
  "IT'S THE BIGGEST TAX REDUCTION IN HISTORY!": ["gran_ley_2025", "it's the biggest tax reduction in history", 0],
  "THE GOLDEN DOME!": ["cupula_2025", "the golden dome", 1],
  "NOBODY'S GOING TO GET AROUND THAT.": ["acero_2025", "nobody's going to get around that", 0],
  "I WAS SAVED BY GOD TO MAKE AMERICA GREAT AGAIN.": ["investidura_2025", "i was saved by god to make america great again", 0],
  "TO PLANT THE STARS AND STRIPES ON THE PLANET MARS!": ["investidura_2025", "plant the stars and stripes on the planet mars", 0],
  "THE GULF OF AMERICA!": ["investidura_2025", "the gulf of america", 0],
  "WE WILL BE THE ENVY OF EVERY NATION!": ["investidura_2025", "we will be the envy of every nation", 0],
  "WE WILL BE A NATION LIKE NO OTHER!": ["investidura_2025", "we will be a nation like no other", 0],
  "WE WILL NOT BE CONQUERED!": ["investidura_2025", "we will not be conquered", 0],
  "WE WILL NOT BE INTIMIDATED!": ["investidura_2025", "we will not be intimidated", 0],
  "AND WE WILL NOT FAIL!": ["investidura_2025", "and we will not fail", 0],
  "AMERICA WILL BE RESPECTED AGAIN!": ["investidura_2025", "america will be respected again", 0],
  "WE WILL DRILL, BABY, DRILL!": ["investidura_2025", "we will drill baby drill", 0],
  "FROM THIS DAY FORWARD, OUR COUNTRY WILL FLOURISH!": ["investidura_2025", "from this day forward our country will flourish", 0],
  "WE WILL DREAM BOLDLY!": ["investidura_2025", "we will dream boldly", 0],
  "I DIDN'T EXPECT THAT REACTION, BUT THAT'S OKAY.": ["onu_2018", "i didn't expect that reaction but that's okay", 0],
  "AMERICA'S ECONOMY IS BOOMING LIKE NEVER BEFORE!": ["onu_2018", "america's economy is booming like never before", 0],
  "AMERICA IS GOVERNED BY AMERICANS!": ["onu_2018", "america is governed by americans", 0],
  "WE REJECT THE IDEOLOGY OF GLOBALISM!": ["onu_2018", "we reject the ideology of globalism", 0],
  //   sotu_2018            «President Trump Delivers the State of the Union Address» (la Casa Blanca, 30/01/2018)
  "THE STATE OF OUR UNION IS STRONG, BECAUSE OUR PEOPLE ARE STRONG!": ["sotu_2018", "the state of our union is strong because our people are strong", 0],
  "THIS, IN FACT, IS OUR NEW AMERICAN MOMENT!": ["sotu_2018", "this in fact is our new american moment", 0],
  "THERE HAS NEVER BEEN A BETTER TIME TO START LIVING THE AMERICAN DREAM!": ["sotu_2018", "there has never been a better time to start living the american dream", 0],
  "AMERICANS ARE DREAMERS TOO!": ["sotu_2018", "americans are dreamers too", 0],
  "WE HAVE ENDED THE WAR ON BEAUTIFUL CLEAN COAL!": ["sotu_2018", "we have ended the war on beautiful clean coal", 0],
  "THE ERA OF ECONOMIC SURRENDER IS TOTALLY OVER!": ["sotu_2018", "the era of economic surrender is totally over", 0],
  //   sotu_2019            «President Trump Delivers the State of the Union Address 2019» (la Casa Blanca, 05/02/2019)
  "VICTORY IS WINNING FOR OUR COUNTRY!": ["sotu_2019", "victory is winning for our country", 0],
  "AMERICA WILL NEVER BE A SOCIALIST COUNTRY!": ["sotu_2019", "america will never be a socialist country", 0],
  "WALLS WORK AND WALLS SAVE LIVES!": ["sotu_2019", "walls work and walls save lives", 0],
  "AN ECONOMIC MIRACLE IS TAKING PLACE!": ["sotu_2019", "an economic miracle is taking place", 0],
  "THAT SOUNDS SO GOOD.": ["sotu_2019", "that sounds so good", 0],
  "GREAT NATIONS DO NOT FIGHT ENDLESS WARS!": ["sotu_2019", "great nations do not fight endless wars", 0],
  "WE ARE BORN FREE, AND WE WILL STAY FREE!": ["sotu_2019", "we are born free and we will stay free", 0],
  "THE HOTTEST ECONOMY ANYWHERE IN THE WORLD!": ["sotu_2019", "the hottest economy anywhere in the world", 0],
};

// WAV de 16 bits y una pista.
export function guardarWav(ruta, d, hz) {
  const b = Buffer.alloc(44 + d.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + d.length * 2, 4); b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(hz, 24);
  b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(d.length * 2, 40);
  for (let i = 0; i < d.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(d[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(ruta, b);
}
