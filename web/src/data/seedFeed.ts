import type { FoodPost } from '../types';

export const SEED_FEED_POSTS: FoodPost[] = [
  {
    id: 'food_burger_artesanal_01',
    name: 'Hambúrguer Artesanal com Bacon e Cheddar',
    description:
      'Sanduíche com pão brioche com gergelim, dois hambúrgueres bovinos, queijo cheddar, bacon crocante, alface, tomate e molho especial.',
    authorName: 'Nutri Juliana',
    authorHandle: '@nutri.juliana',
    postedTimeAgo: '2 min',
    imageUrl: '/images/burger.jpg',
    nutritionTags: ['Alto em sódio', 'Glúten', 'Calorias elevadas', 'Gordura saturada'],
    ingredients: [
      'Farinha de trigo enriquecida (glúten)',
      'Carne bovina moída',
      'Bacon defumado (nitrito de sódio)',
      'Queijo cheddar processado',
      'Molho especial',
      'Sal refinado'
    ],
    caloriesKcal: 685,
    sodiumMg: 1140,
    likesCount: 142,
    isLiked: false,
    totalCommentsCount: 27,
    similarPhotos: [
      { id: 'sim_1', label: 'Bacon Cheddar', imageUrl: '/images/burger.jpg', isSelected: true },
      { id: 'sim_2', label: 'Sub Grelhado', imageUrl: '/images/sub.jpg', isSelected: false },
      { id: 'sim_3', label: 'Bowl Massa', imageUrl: '/images/bowl.jpg', isSelected: false }
    ],
    comments: [
      {
        id: 'c_crit_1',
        foodId: 'food_burger_artesanal_01',
        category: 'critical',
        authorName: 'Nutri Juliana',
        authorHandle: 'nutri.juliana',
        authorInitials: 'NJ',
        avatarBg: '#6D4C41',
        timeAgo: '2 min atrás',
        text: 'Atenção: alto em glúten, sódio e gorduras saturadas. Pode não ser ideal para o dia a dia.',
        likesCount: 18,
        isLiked: false,
        decisorCount: 12,
        isMarkedDecisor: false,
        decisorAvatars: [
          { initials: 'M', bg: '#5C6BC0' },
          { initials: 'A', bg: '#E53935' }
        ],
        replies: [],
        aiScientificNote: 'Carga combinada de sódio (>1100mg) e gorduras saturadas do bacon + cheddar.',
        aiAccuracyPercent: 91
      },
      {
        id: 'c_crit_2',
        foodId: 'food_burger_artesanal_01',
        category: 'critical',
        authorName: 'Dr. Food',
        authorHandle: 'dr.food',
        authorInitials: 'DF',
        avatarBg: '#37474F',
        timeAgo: '5 min atrás',
        text: 'Contêm farinha refinada e aditivos que podem irritar o intestino sensível.',
        likesCount: 11,
        isLiked: false,
        decisorCount: 8,
        isMarkedDecisor: false,
        decisorAvatars: [
          { initials: 'L', bg: '#00897B' },
          { initials: 'R', bg: '#D81B60' }
        ],
        replies: []
      },
      {
        id: 'c_crit_3',
        foodId: 'food_burger_artesanal_01',
        category: 'critical',
        authorName: 'Você',
        authorHandle: 'voce',
        authorInitials: 'VC',
        avatarBg: '#E53935',
        timeAgo: '10 min atrás',
        text: 'Caloria elevada e baixa fibra. Melhor como ocasião, não como hábito.',
        likesCount: 7,
        isLiked: false,
        decisorCount: 5,
        isMarkedDecisor: false,
        isCurrentUser: true,
        decisorAvatars: [
          { initials: 'J', bg: '#1E88E5' },
          { initials: 'P', bg: '#8E24AA' }
        ],
        replies: []
      },
      {
        id: 'c_alert_1',
        foodId: 'food_burger_artesanal_01',
        category: 'alert',
        authorName: 'Dra. Camila',
        authorHandle: 'dra.camila',
        authorInitials: 'DC',
        avatarBg: '#F57C00',
        timeAgo: '14 min atrás',
        text: 'Molho especial costuma concentrar açúcares ocultos e conservantes. Peça à parte.',
        likesCount: 9,
        isLiked: false,
        decisorCount: 9,
        isMarkedDecisor: false,
        decisorAvatars: [{ initials: 'C', bg: '#F57C00' }],
        replies: []
      },
      {
        id: 'c_pos_1',
        foodId: 'food_burger_artesanal_01',
        category: 'positive',
        authorName: 'Coach Lucas',
        authorHandle: 'coach.lucas',
        authorInitials: 'CL',
        avatarBg: '#2E7D32',
        timeAgo: '18 min atrás',
        text: 'Boa fonte de proteína (~34g) e ferro biodisponível após treinos intensos.',
        likesCount: 21,
        isLiked: false,
        decisorCount: 11,
        isMarkedDecisor: false,
        decisorAvatars: [{ initials: 'B', bg: '#2E7D32' }],
        replies: []
      }
    ]
  },
  {
    id: 'food_salmao_grelhado_02',
    name: 'Salmão Grelhado com Arroz e Legumes',
    description:
      'Filé de salmão grelhado servido com brócolis, tomate-cereja, pimentão amarelo e arroz temperado.',
    authorName: 'Rafael Costa',
    authorHandle: '@rafael.costa',
    postedTimeAgo: '2h',
    imageUrl: '/images/salmon.jpg',
    nutritionTags: ['Ômega 3', 'Proteína magra', 'Sem glúten', 'Sódio moderado'],
    ingredients: ['Salmão grelhado', 'Arroz branco', 'Brócolis', 'Tomate-cereja', 'Molho shoyu', 'Azeite'],
    caloriesKcal: 480,
    sodiumMg: 620,
    likesCount: 96,
    isLiked: false,
    totalCommentsCount: 18,
    similarPhotos: [
      { id: 'sal_1', label: 'Salmão', imageUrl: '/images/salmon.jpg', isSelected: true },
      { id: 'sal_2', label: 'Bowl', imageUrl: '/images/bowl.jpg', isSelected: false },
      { id: 'sal_3', label: 'Sub', imageUrl: '/images/sub.jpg', isSelected: false }
    ],
    comments: [
      {
        id: 'c_sal_crit_1',
        foodId: 'food_salmao_grelhado_02',
        category: 'critical',
        authorName: 'juliana.santos',
        authorHandle: 'juliana.santos',
        authorInitials: 'JS',
        avatarBg: '#6D4C41',
        timeAgo: '2h',
        text: 'O salmão veio seco e sem sabor. Pouca apresentação e o arroz estava passado.',
        likesCount: 12,
        isLiked: false,
        decisorCount: 14,
        isMarkedDecisor: false,
        decisorAvatars: [
          { initials: 'R', bg: '#5C6BC0' },
          { initials: 'C', bg: '#E53935' },
          { initials: 'P', bg: '#00897B' }
        ],
        replies: [
          { id: 'r_1', commentId: 'c_sal_crit_1', authorName: 'rafael.costa', text: 'Concordo, faltou suculência.', timeAgo: '1h' },
          { id: 'r_2', commentId: 'c_sal_crit_1', authorName: 'marina.fit', text: 'Na unidade centro é melhor.', timeAgo: '45m' },
          { id: 'r_3', commentId: 'c_sal_crit_1', authorName: 'pedro.lima', text: 'Bem observado!', timeAgo: '20m' }
        ]
      },
      {
        id: 'c_sal_crit_2',
        foodId: 'food_salmao_grelhado_02',
        category: 'critical',
        authorName: 'pedro.lima',
        authorHandle: 'pedro.lima',
        authorInitials: 'PL',
        avatarBg: '#37474F',
        timeAgo: '5h',
        text: 'Faltou temperatura no peixe. O ponto não estava bom.',
        likesCount: 6,
        isLiked: false,
        decisorCount: 5,
        isMarkedDecisor: false,
        decisorAvatars: [
          { initials: 'J', bg: '#1E88E5' },
          { initials: 'C', bg: '#8E24AA' }
        ],
        replies: [{ id: 'r_4', commentId: 'c_sal_crit_2', authorName: 'juliana.santos', text: 'Chegou morno mesmo.', timeAgo: '3h' }]
      },
      {
        id: 'c_sal_alert_1',
        foodId: 'food_salmao_grelhado_02',
        category: 'alert',
        authorName: 'rafael.costa',
        authorHandle: 'rafael.costa',
        authorInitials: 'RC',
        avatarBg: '#F57C00',
        timeAgo: '3h',
        text: 'Molho muito salgado, legumes sem tempero. Não voltaria.',
        likesCount: 8,
        isLiked: false,
        decisorCount: 9,
        isMarkedDecisor: false,
        decisorAvatars: [{ initials: 'M', bg: '#F57C00' }],
        replies: []
      },
      {
        id: 'c_sal_pos_1',
        foodId: 'food_salmao_grelhado_02',
        category: 'positive',
        authorName: 'carla.mendes',
        authorHandle: 'carla.mendes',
        authorInitials: 'CM',
        avatarBg: '#2E7D32',
        timeAgo: '4h',
        text: 'Prato bem montado, sabores equilibrados e ingredientes frescos. Excelente experiência!',
        likesCount: 24,
        isLiked: false,
        decisorCount: 19,
        isMarkedDecisor: true,
        decisorAvatars: [
          { initials: 'L', bg: '#2E7D32' },
          { initials: 'B', bg: '#43A047' },
          { initials: 'T', bg: '#00897B' }
        ],
        replies: [{ id: 'r_5', commentId: 'c_sal_pos_1', authorName: 'lucas.fit', text: 'Excelente fonte de ômega-3!', timeAgo: '2h' }]
      }
    ]
  },
  {
    id: 'food_sub_grelhado_03',
    name: 'Sanduíche Sub de Frango Grelhado',
    description: 'Pão integral com grãos, filé de frango grelhado, queijo derretido, tomate e alface.',
    authorName: 'Marina Alves',
    authorHandle: '@marina.fit',
    postedTimeAgo: '4h',
    imageUrl: '/images/sub.jpg',
    nutritionTags: ['Fonte de proteína', 'Glúten', 'Sódio moderado', 'Fibras'],
    ingredients: ['Pão integral multigrãos (glúten)', 'Peito de frango grelhado', 'Queijo prato', 'Tomate', 'Alface'],
    caloriesKcal: 410,
    sodiumMg: 690,
    likesCount: 74,
    isLiked: false,
    totalCommentsCount: 19,
    similarPhotos: [
      { id: 'sub_1', label: 'Sub', imageUrl: '/images/sub.jpg', isSelected: true },
      { id: 'sub_2', label: 'Burger', imageUrl: '/images/burger.jpg', isSelected: false },
      { id: 'sub_3', label: 'Salmão', imageUrl: '/images/salmon.jpg', isSelected: false }
    ],
    comments: [
      {
        id: 'c_sub_pos_1',
        foodId: 'food_sub_grelhado_03',
        category: 'positive',
        authorName: 'marina.fit',
        authorHandle: 'marina.fit',
        authorInitials: 'MF',
        avatarBg: '#2E7D32',
        timeAgo: '1h',
        text: 'Ótimo equilíbrio entre proteínas do frango e fibras do pão integral.',
        likesCount: 15,
        isLiked: false,
        decisorCount: 10,
        isMarkedDecisor: true,
        decisorAvatars: [{ initials: 'L', bg: '#2E7D32' }],
        replies: []
      },
      {
        id: 'c_sub_crit_1',
        foodId: 'food_sub_grelhado_03',
        category: 'critical',
        authorName: 'Dr. Food',
        authorHandle: 'dr.food',
        authorInitials: 'DF',
        avatarBg: '#37474F',
        timeAgo: '3h',
        text: 'Atenção para celíacos: o pão multigrãos contém glúten.',
        likesCount: 6,
        isLiked: false,
        decisorCount: 7,
        isMarkedDecisor: false,
        decisorAvatars: [{ initials: 'A', bg: '#E53935' }],
        replies: []
      }
    ]
  }
];
