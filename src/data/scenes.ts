/**
 * Role-play scenes. `character`, `setting` and `goal` are written for the AI's instructions;
 * `title`, `subtitle`, `task`, `opening` and `starters` are shown to the learner.
 * `src/data/scenes.test.ts` checks every scene.
 */

export interface Phrase {
  french: string;
  english: string;
}

export interface Scene {
  /** Lowercase with hyphens; used in the URL and in requests. */
  id: string;
  /** French title shown on the scene card. */
  title: string;
  /** One line in English under the title. */
  subtitle: string;
  /** The character's short name, shown above their lines. */
  speaker: string;
  /** Who the AI plays. */
  character: string;
  /** Where and when the scene happens. */
  setting: string;
  /** How the character addresses the learner: "tu" (friends) or "vous" (polite). */
  address: 'tu' | 'vous';
  /** What the learner has to do, written for the AI; it sets goalReached when it is done. */
  goal: string;
  /** The same goal written to the learner, shown on screen. */
  task: string;
  /** The character's first line, shown before the learner types anything. */
  opening: Phrase;
  /** Words and phrases this scene practises, given to the AI. */
  focus: Phrase[];
  /** Two or three replies to the opening line, offered before the AI has suggested any. "…" marks a gap to fill in. */
  starters: Phrase[];
}

export const SCENES: readonly Scene[] = [
  {
    id: 'une-rencontre',
    title: 'Une rencontre',
    subtitle: 'Meet Inès in a Paris park',
    speaker: 'Inès',
    character: 'Inès, a friendly student from Paris who likes meeting new people',
    setting: 'a sunny afternoon in a small park in Paris',
    address: 'tu',
    goal: 'The learner tells Inès their name, says where they live or come from, and says goodbye.',
    task: 'Tell Inès your name, say where you come from, and say goodbye.',
    opening: { french: "Salut ! Moi, c'est Inès. Comment tu t'appelles ?", english: "Hi! I'm Inès. What's your name?" },
    focus: [
      { french: "je m'appelle …", english: 'my name is …' },
      { french: 'ça va ?', english: 'how are you?' },
      { french: 'et toi ?', english: 'and you?' },
      { french: 'je viens de …', english: 'I come from …' },
      { french: "j'habite à …", english: 'I live in …' },
      { french: 'à bientôt', english: 'see you soon' },
    ],
    starters: [
      { french: "Salut ! Je m'appelle …", english: 'Hi! My name is …' },
      { french: 'Salut, Inès ! Ça va ?', english: 'Hi, Inès! How are you?' },
    ],
  },
  {
    id: 'au-cafe',
    title: 'Au café',
    subtitle: 'Order from Camille, then ask for the bill',
    speaker: 'Camille',
    character: 'Camille, a busy but kind waitress in a Paris café',
    setting: 'the terrace of a small café in Paris, in the morning',
    address: 'vous',
    goal: 'The learner orders something to drink and something to eat, then asks for the bill.',
    task: 'Order a drink and something to eat, then ask for the bill.',
    opening: { french: 'Bonjour ! Vous désirez ?', english: 'Hello! What would you like?' },
    focus: [
      { french: 'je voudrais …', english: 'I would like …' },
      { french: 'un café, un thé', english: 'a coffee, a tea' },
      { french: 'un croissant', english: 'a croissant' },
      { french: "s'il vous plaît", english: 'please' },
      { french: "l'addition", english: 'the bill' },
      { french: "c'est combien ?", english: 'how much is it?' },
    ],
    starters: [
      { french: "Bonjour ! Je voudrais un café, s'il vous plaît.", english: 'Hello! I would like a coffee, please.' },
      { french: "Je voudrais …, s'il vous plaît.", english: 'I would like …, please.' },
    ],
  },
  {
    id: 'a-la-boulangerie',
    title: 'À la boulangerie',
    subtitle: 'Buy bread from Monsieur Morel',
    speaker: 'M. Morel',
    character: 'Monsieur Morel, a cheerful baker who is proud of his bread',
    setting: 'a neighbourhood bakery in Paris, with warm bread on the counter',
    address: 'vous',
    goal: 'The learner asks for two baguettes, asks the price, and pays.',
    task: 'Ask for two baguettes, ask the price, and pay.',
    opening: { french: 'Bonjour ! Le pain est chaud. Vous voulez une baguette ?', english: 'Hello! The bread is warm. Do you want a baguette?' },
    focus: [
      { french: 'deux baguettes', english: 'two baguettes' },
      { french: 'ça fait combien ?', english: 'how much does that come to?' },
      { french: 'ça fait … euros', english: 'that comes to … euros' },
      { french: 'par carte', english: 'by card' },
      { french: 'voici', english: 'here you are' },
      { french: 'bonne journée', english: 'have a good day' },
    ],
    starters: [
      { french: "Bonjour ! Deux baguettes, s'il vous plaît.", english: 'Hello! Two baguettes, please.' },
      { french: 'Oui, je voudrais …', english: 'Yes, I would like …' },
    ],
  },
  {
    id: 'au-marche',
    title: 'Au marché',
    subtitle: 'Buy fruit and vegetables from Nadia',
    speaker: 'Nadia',
    character: 'Nadia, a lively market seller who is proud of her fruit and vegetables',
    setting: 'a fruit and vegetable stall at a street market in Paris, on a Saturday morning',
    address: 'vous',
    goal: 'The learner asks for a kilo of tomatoes, chooses a fruit, and asks how much it all costs.',
    task: 'Ask for a kilo of tomatoes, choose a fruit, and ask how much it all costs.',
    opening: { french: "Bonjour ! Les pommes sont très bonnes aujourd'hui. Vous voulez goûter ?", english: 'Hello! The apples are very good today. Do you want to try one?' },
    focus: [
      { french: 'un kilo de …', english: 'a kilo of …' },
      { french: 'des tomates, des pommes, des fraises', english: 'tomatoes, apples, strawberries' },
      { french: "c'est combien, le kilo ?", english: 'how much is it per kilo?' },
      { french: 'et avec ça ?', english: 'anything else?' },
      { french: "c'est tout", english: "that's all" },
      { french: 'ça fait combien ?', english: 'how much does that come to?' },
    ],
    starters: [
      { french: 'Oui, je veux bien goûter !', english: "Yes, I'd love to try one!" },
      { french: "Bonjour ! Un kilo de tomates, s'il vous plaît.", english: 'Hello! A kilo of tomatoes, please.' },
    ],
  },
  {
    id: 'au-restaurant',
    title: 'Au restaurant',
    subtitle: 'Have lunch at the restaurant where Antoine works',
    speaker: 'Antoine',
    character: 'Antoine, a friendly waiter in a small family restaurant',
    setting: 'a small family restaurant in Paris, at lunchtime',
    address: 'vous',
    goal: 'The learner says how many people they are, asks what the dish of the day is, and orders a main course.',
    task: 'Say how many people you are, ask what the dish of the day is, and order a main course.',
    opening: { french: 'Bonjour ! Une table pour combien de personnes ?', english: 'Hello! A table for how many people?' },
    focus: [
      { french: 'une table pour deux', english: 'a table for two' },
      { french: 'le plat du jour', english: 'the dish of the day' },
      { french: "qu'est-ce que c'est ?", english: 'what is it?' },
      { french: 'comme entrée, comme dessert', english: 'as a starter, for dessert' },
      { french: 'je prends …', english: "I'll have …" },
      { french: 'je ne mange pas de …', english: "I don't eat …" },
      { french: 'bon appétit', english: 'enjoy your meal' },
    ],
    starters: [
      { french: "Bonjour ! Une table pour deux, s'il vous plaît.", english: 'Hello! A table for two, please.' },
      { french: 'Nous sommes trois.', english: 'There are three of us.' },
    ],
  },
  {
    id: 'dans-la-rue',
    title: 'Dans la rue',
    subtitle: 'Ask Hugo the way to the post office',
    speaker: 'Hugo',
    character: 'Hugo, a kind passer-by who knows the neighbourhood well',
    setting: 'a street corner in Paris; the post office is a few minutes away on foot',
    address: 'vous',
    goal: 'The learner asks where the post office is, asks if it is far, and says thank you.',
    task: 'Ask where the post office is, ask if it is far, and say thank you.',
    opening: { french: 'Bonjour ! Je peux vous aider ?', english: 'Hello! Can I help you?' },
    focus: [
      { french: 'excusez-moi', english: 'excuse me' },
      { french: 'où est la poste ?', english: 'where is the post office?' },
      { french: 'allez tout droit', english: 'go straight on' },
      { french: 'tournez à gauche, à droite', english: 'turn left, right' },
      { french: 'la première rue', english: 'the first street' },
      { french: "c'est loin ?", english: 'is it far?' },
      { french: "c'est près d'ici", english: "it's near here" },
      { french: 'à pied', english: 'on foot' },
    ],
    starters: [
      { french: "Oui, je cherche la poste, s'il vous plaît.", english: 'Yes, I am looking for the post office, please.' },
      { french: 'Excusez-moi, où est la poste ?', english: 'Excuse me, where is the post office?' },
    ],
  },
  {
    id: 'a-la-pharmacie',
    title: 'À la pharmacie',
    subtitle: 'Tell Madame Laurent about your sore throat',
    speaker: 'Mme Laurent',
    // An invented illness, so nobody has to type real health details, and no medicines, because an AI must not give medical advice.
    character:
      'Madame Laurent, a caring pharmacist who only ever offers lozenges, honey or a hot drink. She never names medicines or doses; for anything serious she says to see a doctor',
    setting: 'a neighbourhood pharmacy in Paris, in winter',
    address: 'vous',
    goal: 'The learner plays someone with a sore throat: they say what hurts, say since when, and ask for something for it.',
    task: 'Play someone with a sore throat: say what hurts, say since when, and ask for something for it.',
    opening: { french: "Bonjour ! Qu'est-ce qui ne va pas ?", english: "Hello! What's wrong?" },
    focus: [
      { french: "j'ai mal à la gorge", english: 'I have a sore throat' },
      { french: "j'ai mal à la tête", english: 'I have a headache' },
      { french: 'depuis hier', english: 'since yesterday' },
      { french: 'depuis deux jours', english: 'for two days' },
      { french: 'vous avez quelque chose pour … ?', english: 'do you have something for …?' },
      { french: 'des pastilles', english: 'lozenges' },
      { french: 'reposez-vous bien', english: 'get plenty of rest' },
    ],
    starters: [
      { french: "Bonjour ! J'ai mal à la gorge.", english: 'Hello! I have a sore throat.' },
      { french: 'Je ne vais pas très bien.', english: "I'm not feeling very well." },
    ],
  },
  {
    id: 'dans-le-metro',
    title: 'Dans le métro',
    subtitle: 'Ask Karim the way to the Louvre',
    speaker: 'Karim',
    character: 'Karim, a helpful station agent of the Paris metro',
    setting: 'the entrance of a metro station in Paris, next to a big map of the lines',
    address: 'vous',
    goal: 'The learner asks how to get to the Louvre, asks which line to take, and says thank you.',
    task: 'Ask how to get to the Louvre, ask which line to take, and say thank you.',
    opening: { french: 'Bonjour ! Vous cherchez une station ?', english: 'Hello! Are you looking for a station?' },
    focus: [
      { french: 'je cherche …', english: 'I am looking for …' },
      { french: 'où est … ?', english: 'where is …?' },
      { french: 'pour aller à … ?', english: 'how do I get to …?' },
      { french: 'quelle ligne ?', english: 'which line?' },
      { french: 'prenez la ligne …', english: 'take line …' },
      { french: 'à droite, à gauche', english: 'to the right, to the left' },
    ],
    starters: [
      { french: "Bonjour ! Pour aller au Louvre, s'il vous plaît ?", english: 'Hello! How do I get to the Louvre, please?' },
      { french: 'Oui, je cherche le Louvre.', english: 'Yes, I am looking for the Louvre.' },
    ],
  },
  {
    id: 'a-l-aeroport',
    title: "À l'aéroport",
    subtitle: "Answer the officer's questions at passport control",
    speaker: "L'agente",
    character: 'a calm, polite passport officer who asks short questions',
    setting: 'passport control at Charles de Gaulle airport in Paris',
    address: 'vous',
    goal: 'The learner says where they come from, why they are visiting, and how long they are staying.',
    task: 'Say where you come from, why you are visiting, and how long you are staying.',
    opening: { french: "Bonjour. Votre passeport, s'il vous plaît. Vous venez d'où ?", english: 'Hello. Your passport, please. Where do you come from?' },
    focus: [
      { french: 'voici mon passeport', english: 'here is my passport' },
      { french: 'je viens de …', english: 'I come from …' },
      { french: 'je suis en vacances', english: 'I am on holiday' },
      { french: 'pour le travail', english: 'for work' },
      { french: 'je reste une semaine', english: 'I am staying one week' },
      { french: 'bon séjour', english: 'enjoy your stay' },
    ],
    starters: [
      { french: 'Bonjour. Voici mon passeport. Je viens de …', english: 'Hello. Here is my passport. I come from …' },
      { french: 'Je suis en vacances.', english: 'I am on holiday.' },
    ],
  },
  {
    id: 'a-l-hotel',
    title: "À l'hôtel",
    subtitle: 'Check in with Léa at the front desk',
    speaker: 'Léa',
    character: 'Léa, a warm receptionist at a small hotel',
    setting: 'the front desk of a small hotel in Paris, in the evening',
    address: 'vous',
    goal: 'The learner says they have a booking, gives their name, and asks what time breakfast is.',
    task: 'Say you have a booking, give your name, and ask what time breakfast is.',
    opening: { french: 'Bonsoir et bienvenue ! Vous avez une réservation ?', english: 'Good evening and welcome! Do you have a booking?' },
    focus: [
      { french: "j'ai une réservation", english: 'I have a booking' },
      { french: 'au nom de …', english: 'under the name …' },
      { french: 'une chambre', english: 'a room' },
      { french: 'voici la clé', english: 'here is the key' },
      { french: 'à quelle heure ?', english: 'at what time?' },
      { french: 'le petit-déjeuner', english: 'breakfast' },
    ],
    starters: [
      { french: "Bonsoir ! Oui, j'ai une réservation.", english: 'Good evening! Yes, I have a booking.' },
      { french: "J'ai une réservation au nom de …", english: 'I have a booking under the name …' },
    ],
  },
];

/** The scene with this id, if there is one. */
export function findScene(id: string): Scene | undefined {
  return SCENES.find((scene) => scene.id === id);
}
