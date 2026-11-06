/**
 * 行业案例内容库：按行业组织，文案随语言切换。
 * 结构参考 me-qr 行业页：行业定位 -> 常见贴码位 -> 真实场景 -> 关键指标 -> 一条常见问题。
 */
import { Language } from '@/store/system-setting';

export interface IndustryUse {
  title: string;
  desc: string;
}

export interface IndustryStory {
  title: string;
  challenge: string;
  action: string;
  result: string;
}

export interface IndustryText {
  name: string;
  tagline: string;
  uses: IndustryUse[];
  story: IndustryStory;
  metricLabels: string[];
  faq: { question: string; answer: string };
}

export interface IndustryCase {
  id: string;
  badge: string;
  metricValues: string[];
  text: Record<string, IndustryText>;
}

export const INDUSTRY_IDS = [
  'restaurant',
  'retail',
  'education',
  'realestate',
  'travel'
] as const;

const ZH_CN: Record<string, IndustryText> = {
  restaurant: {
    name: '餐饮门店',
    tagline: '一张桌子一个码，菜单、招牌菜视频、优惠和好评都在扫码之后。',
    uses: [
      {
        title: '桌角立牌 / 菜单码',
        desc: '扫码看当季菜单与招牌菜短视频，改价换图在后台直接发布，不必重印。'
      },
      {
        title: '收银台 / 等位区',
        desc: '扫码看后厨实拍与会员日套餐，把等位的二十分钟变成下单时间。'
      },
      {
        title: '外卖封签 / 打包袋',
        desc: '扫码进好评引导页，一条真实评价比一张代金券更能带回客人。'
      }
    ],
    story: {
      title: '一家六十座商场店的菜单视频化',
      challenge: '菜单每季度重印，成本高；顾客看图点单，招牌菜的味道讲不出来。',
      action:
        '桌角码统一指向一个聚合页：招牌菜四十秒短视频、套餐、会员日与排队进度放在同一页。',
      result:
        '菜单改版从一周压缩到十分钟，套餐复点与会员日到店都能在同一张报表里看到。'
    },
    metricLabels: ['套餐加购提升', '菜单改版上线', '会员日到店倍数'],
    faq: {
      question: '餐饮门店最需要哪一种码？',
      answer:
        '先做桌码。桌码承接菜单与视频，是复点率最高的入口；等位码和封签码做评价与复购，第二步再加。'
    }
  },
  retail: {
    name: '零售门店',
    tagline: '货架上一个码，使用说明、演示视频和售后都装进顾客手机。',
    uses: [
      {
        title: '货架端头 / 价签',
        desc: '扫码看六十秒使用演示与规格对比，导购不在身边也能把卖点讲清楚。'
      },
      {
        title: '收银台 / 小票',
        desc: '扫码进会员注册与积分页，一次性小票换成可以回访的入口。'
      },
      {
        title: '橱窗海报 / 快闪',
        desc: '扫码看新品穿搭视频与到店礼，路过的人也能留下联系方式。'
      }
    ],
    story: {
      title: '连锁生活馆把讲解视频放上货架',
      challenge: '品类多、导购少，顾客拿起又放下，成交靠运气。',
      action:
        '高单价品类配演示视频聚合页，码贴在端头，页尾挂留资表单，按门店分码统计。',
      result: '无人讲解时段的成交上升，用法咨询与退换明显减少。'
    },
    metricLabels: ['端架成交提升', '售后咨询下降', '会员注册倍数'],
    faq: {
      question: '门店已经有小程序，还需要聚合页吗？',
      answer:
        '需要区分用途。小程序适合交易闭环，聚合页适合线下扫码后的内容承接：视频、说明、表单一次到位，改内容不用发版。'
    }
  },
  education: {
    name: '教育培训',
    tagline: '一张码收齐试听课、师资、学员作品和报名表。',
    uses: [
      {
        title: '校区前台 / 易拉宝',
        desc: '扫码看试听课片段与教室实拍，家长先看完再谈，成交少一半拉扯。'
      },
      {
        title: '课程海报 / 单页',
        desc: '扫码进课程大纲与师资页，底部直接收报名表单，渠道分开贴码即可分辨来源。'
      },
      {
        title: '结课作品集',
        desc: '扫码看学员成果视频，老学员的结课作品变成下一季招生的素材。'
      }
    ],
    story: {
      title: '少儿编程校区把宣传单换成一个码',
      challenge:
        '地推发单转化低，家长想了解课程却找不到入口，线索回来也说不清来自哪场活动。',
      action:
        '单页只留一个码，指向试听视频、学员作品与报名表单的聚合页；不同校区、不同活动各生成一个码。',
      result: '线索来源第一次能说清楚，无效线索减少，试听到场率上升。'
    },
    metricLabels: ['单条线索成本下降', '试听到场提升', '可区分投放渠道'],
    faq: {
      question: '招生季怎么快速判断哪个渠道有效？',
      answer:
        '给每个渠道单独生成二维码，后台按码看扫码量、留资量与停留时长，一周就能把预算挪到有效渠道。'
    }
  },
  realestate: {
    name: '房产家居',
    tagline: '门牌上一个码，户型、样板间视频和周边配套随时回看。',
    uses: [
      {
        title: '售楼处 / 样板间',
        desc: '扫码看户型讲解与样板间漫游视频，客户回家还能反复看、转给家人。'
      },
      {
        title: '围挡 / 道闸 / 户外',
        desc: '扫码进项目主页与预约看房表单，把一次路过变成一条线索。'
      },
      {
        title: '家居门店场景区',
        desc: '扫码看搭配案例与尺寸说明，逛店没做完的决定延到晚上继续。'
      }
    ],
    story: {
      title: '一个新盘把看完就走变成回家接着看',
      challenge:
        '客户到访一次记不住户型细节，顾问跟进缺少合理的第二次接触理由。',
      action:
        '顾问发送同一个聚合页：户型视频、样板间实拍、周边配套与预约表单，后台可看谁打开过、停留多久。',
      result: '二次到访上升，跟进从凭感觉变成看数据。'
    },
    metricLabels: ['二次到访提升', '页面回访率', '平均停留时长'],
    faq: {
      question: '客户只看一次视频会下单吗？',
      answer:
        '重点不在一次成交，而在可回访。码留在客户手机里，顾问能看见打开记录，跟进时机比话术更重要。'
    }
  },
  travel: {
    name: '旅游酒店',
    tagline: '房卡套上一个码，设施、路线、餐饮和评价都在里面。',
    uses: [
      {
        title: '前台 / 房卡套',
        desc: '扫码看早餐时间、班车路线与设施视频，前台不必一天回答八十遍同样的问题。'
      },
      {
        title: '景区 / 展馆点位',
        desc: '扫码听讲解视频与路线图，不用下载应用，走开也不留存在手机里。'
      },
      {
        title: '退房问卷 / 留言台',
        desc: '扫码提交评价并领取下次优惠，不满先在站内解决，再决定要不要公开。'
      }
    ],
    story: {
      title: '山景民宿把问路变成自助',
      challenge:
        '停车、早餐、徒步路线每天重复讲，客人转头又忘，差评里还常写着沟通不清。',
      action:
        '房卡套印码，聚合页放设施视频、徒步路线、天气提醒与周边餐厅，底部挂好评引导。',
      result: '前台重复问答减少，评分与复订同步走高。'
    },
    metricLabels: ['前台重复问答下降', '平台评分', '复订提升'],
    faq: {
      question: '游客只用一次，做码有意义吗？',
      answer:
        '有。住中的一次满意会直接写进评价，退房页的好评引导与下次优惠码，是把一次性客人变成回头客的最短路径。'
    }
  }
};

const ES_ES: Record<string, IndustryText> = {
  restaurant: {
    name: 'Restaurantes',
    tagline:
      'Un código por mesa: menú, videos de los platillos estrella, promociones y reseñas después de escanear.',
    uses: [
      {
        title: 'Display de mesa / menú QR',
        desc: 'El cliente ve el menú de temporada y videos cortos de los platillos estrella. Cambiar precio o foto se publica en el panel, sin reimprimir.'
      },
      {
        title: 'Caja / área de espera',
        desc: 'Videos de cocina y combos para socios convierten los veinte minutos de espera en tiempo de venta.'
      },
      {
        title: 'Etiqueta de entrega / bolsa',
        desc: 'El escaneo abre la página de reseñas; una opinión real trae más clientes que un vale de descuento.'
      }
    ],
    story: {
      title: 'Un local de 60 mesas digitalizó su menú',
      challenge:
        'El menú se reimprimía cada trimestre y la foto no explica a qué sabe el platillo estrella.',
      action:
        'Todos los códigos de mesa apuntan a una sola página: video de 40 segundos, combos, día de socios y tiempo de espera en el mismo lugar.',
      result:
        'Actualizar el menú pasó de una semana a diez minutos, y la venta de combos se mide en el mismo reporte.'
    },
    metricLabels: [
      'venta adicional de combos',
      'tiempo de actualizar menú',
      'visitas al día de socios'
    ],
    faq: {
      question: '¿Qué código necesita más un restaurante?',
      answer:
        'Empieza por el de mesa: es el que más reorden genera. El de caja y el de entrega sirven para reseñas y recompra, se agregan después.'
    }
  },
  retail: {
    name: 'Tiendas y retail',
    tagline:
      'Un código en el anaquel cabe el instructivo, el video de uso y el soporte.',
    uses: [
      {
        title: 'Cabecera de anaquel / etiqueta',
        desc: 'Video de uso de 60 segundos y comparativa de versiones: el cliente entiende el valor sin vendedor al lado.'
      },
      {
        title: 'Caja / ticket',
        desc: 'El escaneo abre registro de membresía y puntos; el ticket desechable se vuelve un canal de retorno.'
      },
      {
        title: 'Vitrina / pop-up',
        desc: 'Videos de novedades y regalo de bienvenida; quien solo pasaba deja su contacto.'
      }
    ],
    story: {
      title: 'Una cadena subió videos de demostración al anaquel',
      challenge:
        'Muchos SKU y poco personal: el cliente toma el producto, lo duda y lo regresa.',
      action:
        'Las categorías de mayor precio llevan página con video de demostración, código en cabecera y formulario de contacto al final, uno distinto por tienda.',
      result:
        'Subió el cierre en horarios sin vendedor y bajaron las dudas postventa.'
    },
    metricLabels: [
      'cierre en cabecera',
      'consultas postventa',
      'registros de membresía'
    ],
    faq: {
      question: 'Si ya tengo app, ¿para qué una página?',
      answer:
        'La app cierra la venta; la página responde después del escaneo en la tienda: video, instructivo y formulario, sin actualizar versiones ni forzar descargas.'
    }
  },
  education: {
    name: 'Escuelas y cursos',
    tagline:
      'Un código reúne la clase de muestra, los maestros, los trabajos de alumnos y la inscripción.',
    uses: [
      {
        title: 'Recepción / banner',
        desc: 'Los padres ven un fragmento de clase y las instalaciones antes de sentarse a negociar.'
      },
      {
        title: 'Cartel / folleto',
        desc: 'El escaneo abre temario y maestros, con formulario de inscripción al final; un código distinto por campaña permite saber de dónde llegó cada contacto.'
      },
      {
        title: 'Portafolio de fin de curso',
        desc: 'Los trabajos en video de los alumnos se vuelven el material de publicidad del siguiente ciclo.'
      }
    ],
    story: {
      title: 'Una academia de programación cambió el folleto por un código',
      challenge:
        'Se repartían cientos de hojas, casi nadie las abrían, y los contactos regresaban sin saber de qué evento vinieron.',
      action:
        'Una sola hoja con un código hacia la página de clase de muestra, trabajos de alumnos y formulario; cada sede y cada feria con su propio código.',
      result:
        'Por primera vez se pudo asignar cada lead a un canal, bajar el costo por contacto y subir la asistencia a la clase de prueba.'
    },
    metricLabels: [
      'costo por contacto',
      'asistencia a clase de prueba',
      'canales identificables'
    ],
    faq: {
      question: '¿Cómo sé qué canal funciona en temporada de inscripciones?',
      answer:
        'Genera un código por canal y revisa escaneos, registros y tiempo de permanencia. En una semana mueves el presupuesto a lo que sí rinde.'
    }
  },
  realestate: {
    name: 'Bienes raíces y hogar',
    tagline:
      'Un código en la puerta: tipos de unidad, recorrido de muestra y alrededores, siempre a mano.',
    uses: [
      {
        title: 'Sala de ventas / unidad muestra',
        desc: 'El interesado se lleva el recorrido en video y lo revisa con la familia esa misma noche.'
      },
      {
        title: 'Valla / acceso / exterior',
        desc: 'El escaneo abre la ficha del proyecto y la agenda de visita: un paso más que pasar de largo.'
      },
      {
        title: 'Escaparate de mobiliario',
        desc: 'Casos de decoración y medidas exactas; la decisión que no cerró en la tienda se cierra en casa.'
      }
    ],
    story: {
      title: 'Un desarrollo nuevo convirtió la visita en seguimiento',
      challenge:
        'En una sola visita nadie recuerda los detalles del tipo de unidad, y el asesor pierde el pretexto para volver a escribir.',
      action:
        'El asesor comparte una única página con video del tipo de unidad, recorrido de muestra, alrededores y agenda; el panel muestra quién la abrió y cuánto la vio.',
      result:
        'Subieron las segundas visitas y el seguimiento dejó de ser adivinanza.'
    },
    metricLabels: [
      'segundas visitas',
      'revisitas de la página',
      'permanencia media'
    ],
    faq: {
      question: '¿Un video basta para cerrar?',
      answer:
        'No se trata de cerrar en un visto. Se trata de que la página quede en el teléfono del cliente y de que el asesor vea cuándo abrirla para escribir en el momento correcto.'
    }
  },
  travel: {
    name: 'Turismo y hospedaje',
    tagline:
      'Un código en el llavero: instalaciones, rutas, comedor y reseñas en un solo lugar.',
    uses: [
      {
        title: 'Recepción / llavero',
        desc: 'Horarios de comedor, transporte y videos de instalaciones; el personal deja de repetir lo mismo ochenta veces al día.'
      },
      {
        title: 'Punto de interés / museo',
        desc: 'Audio y video de la guía con mapa, sin obligar a descargar una aplicación.'
      },
      {
        title: 'Encuesta de salida',
        desc: 'El huésped deja su opinión y recibe un beneficio para la próxima; lo incómodo se resuelve adentro, antes de la reseña pública.'
      }
    ],
    story: {
      title: 'Una cabaña de montaña dejó de dar indicaciones',
      challenge:
        'Estacionamiento, desayuno y rutas de caminata se explicaban cada día, y las reseñas decían que la información no era clara.',
      action:
        'El llavero lleva un código hacia la página con video de instalaciones, rutas, clima y restaurantes cercanos, con atajo a reseñas al final.',
      result:
        'Bajaron las preguntas repetidas y subieron la calificación y las reservaciones directas.'
    },
    metricLabels: [
      'preguntas repetidas',
      'calificación en plataformas',
      'reservaciones directas'
    ],
    faq: {
      question: 'El huésped se va en tres días, ¿sirve el código?',
      answer:
        'Sí: la satisfacción durante la estancia se convierte en reseña, y el beneficio de regreso en la pantalla al hacer el check-out es el camino más corto a una segunda reserva.'
    }
  }
};

const EN_US: Record<string, IndustryText> = {
  restaurant: {
    name: 'Restaurants',
    tagline:
      'One code per table: menu, hero-dish videos, offers and reviews, all after the scan.',
    uses: [
      {
        title: 'Table tent card / menu code',
        desc: 'Guests open the seasonal menu and short videos of signature dishes. Price or photo changes publish from the dashboard, no reprinting.'
      },
      {
        title: 'Checkout counter / waiting area',
        desc: 'Kitchen videos and member combos turn a twenty-minute wait into ordering time.'
      },
      {
        title: 'Delivery seal / takeout bag',
        desc: 'The scan opens a review page. One honest review brings back more guests than a discount voucher.'
      }
    ],
    story: {
      title: 'A 60-seat mall restaurant moved its menu to video',
      challenge:
        'The menu was reprinted every quarter, and a photo cannot explain how the signature dish tastes.',
      action:
        'Every table code points to one page: 40-second dish videos, set menus, member day and queue status in the same place.',
      result:
        'Menu updates went from one week to ten minutes, and combo sales show up in the same report.'
    },
    metricLabels: [
      'add-on combo sales',
      'menu update time',
      'member-day traffic'
    ],
    faq: {
      question: 'Which code does a restaurant need first?',
      answer:
        'Start with the table code. It drives the most repeat orders. Counter and delivery codes handle reviews and return visits, and can come second.'
    }
  },
  retail: {
    name: 'Retail stores',
    tagline:
      'One code on the shelf holds the manual, the demo video and the after-sales page.',
    uses: [
      {
        title: 'Shelf edge / price tag',
        desc: 'A 60-second demo and a version comparison make the value clear without a salesperson nearby.'
      },
      {
        title: 'Checkout / receipt',
        desc: 'The scan opens membership sign-up and points, turning a disposable receipt into a return channel.'
      },
      {
        title: 'Window poster / pop-up',
        desc: 'New-arrival styling videos and an in-store gift let passers-by leave contact details.'
      }
    ],
    story: {
      title: 'A home-goods chain put demo videos on the shelf',
      challenge:
        'Too many SKUs, too few staff: customers pick an item up, hesitate, and put it back.',
      action:
        'Higher-priced categories got a demo-video page, a shelf-edge code and a lead form at the bottom, with a separate code per store.',
      result:
        'Sales rose during unstaffed hours and after-sales questions dropped.'
    },
    metricLabels: [
      'shelf-edge conversion',
      'after-sales questions',
      'membership sign-ups'
    ],
    faq: {
      question: 'We already have an app. Do we still need a page?',
      answer:
        'They do different jobs. The app closes the sale; the page answers what happens right after a scan in store: video, instructions and a form, with no release cycle and no forced install.'
    }
  },
  education: {
    name: 'Schools and courses',
    tagline:
      'One code collects trial lessons, teachers, student work and enrolment.',
    uses: [
      {
        title: 'Reception / roll-up banner',
        desc: 'Parents watch a lesson clip and the classrooms before the sales conversation starts.'
      },
      {
        title: 'Course poster / flyer',
        desc: 'The scan opens the syllabus and teacher page with an enrolment form below; one code per campaign shows where each lead came from.'
      },
      {
        title: 'End-of-course portfolio',
        desc: 'Student results in video become next season recruitment material.'
      }
    ],
    story: {
      title: 'A coding school replaced its flyer with one code',
      challenge:
        'Flyers were handed out by the hundred and ignored, and leads came back with no trace of the event that produced them.',
      action:
        'One page, one code: trial lesson, student work and an enrolment form. Every campus and every fair got its own code.',
      result:
        'Lead source became visible for the first time, cost per lead fell and trial attendance rose.'
    },
    metricLabels: [
      'cost per lead',
      'trial attendance',
      'distinguishable channels'
    ],
    faq: {
      question: 'How do I tell which channel works during enrolment season?',
      answer:
        'Issue a separate code per channel and compare scans, form submissions and time on page. After one week you can move budget to what performs.'
    }
  },
  realestate: {
    name: 'Property and home',
    tagline:
      'One code at the door: floor plans, show-home tours and the neighbourhood, always available.',
    uses: [
      {
        title: 'Sales office / show unit',
        desc: 'Buyers keep the unit walkthrough on their phone and review it with family the same evening.'
      },
      {
        title: 'Site hoarding / gate / outdoor',
        desc: 'The scan opens the project page and a viewing booking form, turning a drive-by into a lead.'
      },
      {
        title: 'Furniture showroom corner',
        desc: 'Styling cases and exact dimensions let a decision that did not close in store finish at home.'
      }
    ],
    story: {
      title: 'A new development turned one visit into a follow-up',
      challenge:
        'After a single visit nobody remembers the unit details, and advisors lack a reason to write back.',
      action:
        'Advisors share one page with unit video, show-home shots, surroundings and a booking form; the dashboard shows who opened it and for how long.',
      result: 'Second visits increased and follow-up became evidence-based.'
    },
    metricLabels: ['second visits', 'page return rate', 'average dwell time'],
    faq: {
      question: 'Will one video close a buyer?',
      answer:
        'The goal is not a same-day sale. It is keeping the page on the buyers phone and letting the advisor see when it was opened, so the next message lands at the right moment.'
    }
  },
  travel: {
    name: 'Travel and hospitality',
    tagline:
      'One code on the key fob: facilities, routes, dining and reviews in one place.',
    uses: [
      {
        title: 'Front desk / key card',
        desc: 'Breakfast hours, shuttle times and facility videos, so staff stop answering the same question eighty times a day.'
      },
      {
        title: 'Attraction / museum point',
        desc: 'Guide video and route map with no app install required.'
      },
      {
        title: 'Check-out survey',
        desc: 'Guests leave feedback and claim a return benefit, and problems get solved before they reach a public review.'
      }
    ],
    story: {
      title: 'A mountain guesthouse stopped giving directions',
      challenge:
        'Parking, breakfast and trail routes were explained daily and forgotten, and reviews mentioned unclear information.',
      action:
        'The key fob carries one code to a page with facility videos, trail routes, weather notes and nearby restaurants, plus a review shortcut at the bottom.',
      result:
        'Repeated questions dropped while ratings and direct bookings climbed.'
    },
    metricLabels: [
      'repeated front-desk questions',
      'platform rating',
      'direct rebookings'
    ],
    faq: {
      question: 'Guests stay only three days. Is the code worth it?',
      answer:
        'Yes. Satisfaction during the stay turns into a review, and the return offer shown at check-out is the shortest path to a second booking.'
    }
  }
};

const ZH_TW: Record<string, IndustryText> = {
  restaurant: {
    name: '餐飲門市',
    tagline: '一桌一碼，菜單、招牌影片、優惠與好評都在掃碼之後。',
    uses: [
      {
        title: '桌角立牌 / 菜單碼',
        desc: '掃描看當季菜單與招牌菜短影片，改價換圖在後台直接發佈，不必重印。'
      },
      {
        title: '收銀台 / 等候區',
        desc: '掃描看廚房實拍與會員日套餐，把等位的二十分鐘變成下單時間。'
      },
      {
        title: '外賣封條 / 打包袋',
        desc: '掃描進入好評引導頁，一條真實評價比一張折價券更能帶回客人。'
      }
    ],
    story: {
      title: '一家六十座商場店的菜單影片化',
      challenge: '菜單每季重印，成本高；顧客看圖點單，招牌菜的味道講不出來。',
      action:
        '桌角碼統一指向同一個聚合頁：招牌菜四十秒短影片、套餐、會員日與排隊進度放在同一頁。',
      result:
        '菜單改版從一週壓縮到十分鐘，套餐複點與會員日到店都能在同一張報表看到。'
    },
    metricLabels: ['套餐加購提升', '菜單改版上線', '會員日到店倍數'],
    faq: {
      question: '餐飲門市最需要哪一種碼？',
      answer:
        '先做桌碼。桌碼承接菜單與影片，是複點率最高的入口；等候碼與封條碼做評價與回購，第二步再加。'
    }
  },
  retail: {
    name: '零售門市',
    tagline: '貨架上一個碼，使用說明、示範影片與售後都放進顧客手機。',
    uses: [
      {
        title: '貨架端頭 / 價簽',
        desc: '掃描看六十秒使用示範與規格比較，導購不在身邊也能講清楚賣點。'
      },
      {
        title: '收銀台 / 收據',
        desc: '掃描進入會員註冊與積分頁，一次性收據換成可以回訪的入口。'
      },
      {
        title: '櫥窗海報 / 快閃',
        desc: '掃描看新品搭配影片與到店禮，路過的人也能留下聯絡方式。'
      }
    ],
    story: {
      title: '連鎖生活館把示範影片放上貨架',
      challenge: '品類多、導購少，顧客拿起又放下，成交靠運氣。',
      action:
        '高單價品類配示範影片聚合頁，碼貼在端頭，頁尾掛留資表單，按門市分碼統計。',
      result: '無人講解時段成交上升，用法諮詢與退換明顯減少。'
    },
    metricLabels: ['端架成交提升', '售後諮詢下降', '會員註冊倍數'],
    faq: {
      question: '門市已經有小程式，還需要聚合頁嗎？',
      answer:
        '用途不同。小程序適合交易閉環，聚合頁適合線下掃碼後的內容承接：影片、說明、表單一次到位，改內容不用發版。'
    }
  },
  education: {
    name: '教育培訓',
    tagline: '一個碼收齊試聽課、師資、學員作品與報名表。',
    uses: [
      {
        title: '校區前台 / 易拉寶',
        desc: '掃描看試聽課片段與教室實拍，家長先看完再談，成交少一半拉扯。'
      },
      {
        title: '課程海報 / 單頁',
        desc: '掃描進入課程大綱與師資頁，底部直接收報名表單，依渠道分碼即可分辨來源。'
      },
      {
        title: '結課作品集',
        desc: '掃描看學員成果影片，舊學員的結課作品變成下一季招生素材。'
      }
    ],
    story: {
      title: '少儿編程校區把傳單換成一個碼',
      challenge:
        '地推發單轉換低，家長想了解課程卻找不到入口，回來的線索也說不清來自哪場活動。',
      action:
        '單頁只留一個碼，指向試聽影片、學員作品與報名表單的聚合頁；不同校區、不同活動各產生一個碼。',
      result: '線索來源第一次能說清楚，無效線索減少，試聽到場率上升。'
    },
    metricLabels: ['單條線索成本下降', '試聽到場提升', '可區分投放渠道'],
    faq: {
      question: '招生季怎麼快速判斷哪個渠道有效？',
      answer:
        '為每個渠道單獨產生二維碼，後台依碼看掃描量、留資量與停留時間，一週就能把預算挪到有效渠道。'
    }
  },
  realestate: {
    name: '房產家居',
    tagline: '門牌上一個碼，戶型、樣板間影片與周邊配套隨時可看。',
    uses: [
      {
        title: '銷售中心 / 樣板間',
        desc: '掃描看戶型解說與樣板間漫遊影片，客戶離場後仍能反覆看、轉給家人。'
      },
      {
        title: '圍籬 / 門 / 戶外',
        desc: '掃描進入項目主页與預約看屋表單，把一次路過變成一條線索。'
      },
      {
        title: '家居門市場景區',
        desc: '掃描看搭配案例與尺寸說明，逛店沒做完的決定延到晚上繼續。'
      }
    ],
    story: {
      title: '一個新盤把看完就走變成回家接著看',
      challenge:
        '客戶到訪一次記不住戶型細節，業務跟進缺少合理的第二次接觸理由。',
      action:
        '業務發送同一個聚合頁：戶型影片、樣板間實拍、周邊配套與預約表單，後台可看誰開過、停留多久。',
      result: '二次到訪上升，跟進從憑感覺變成看數據。'
    },
    metricLabels: ['二次到訪提升', '頁面回訪率', '平均停留時間'],
    faq: {
      question: '客戶只看一次影片會下單嗎？',
      answer:
        '重點不在一次成交，而在可回訪。碼留在客戶手機裡，業務能看見開啟紀錄，跟進時機比話術更重要。'
    }
  },
  travel: {
    name: '旅遊飯店',
    tagline: '房卡套上一個碼，設施、路線、餐飲與評價都在裡面。',
    uses: [
      {
        title: '前台 / 房卡套',
        desc: '掃描看早餐時間、接駁路線與設施影片，前台不必一天回答八十遍同樣的問題。'
      },
      {
        title: '景區 / 場館點位',
        desc: '掃描聽解說影片與路線圖，不必下載應用，離開也不留在手機裡。'
      },
      {
        title: '退房問卷 / 留言台',
        desc: '掃描提交評價並領取下次優惠，不滿意先在站內解決，再決定要不要公開。'
      }
    ],
    story: {
      title: '山景民宿把問路變成自助',
      challenge:
        '停車、早餐、徒步路線每天重複講，客人轉頭又忘，評價裡還常寫著溝通不清楚。',
      action:
        '房卡套印碼，聚合頁放設施影片、徒步路線、天氣提醒與周邊餐廳，底部掛好評引導。',
      result: '前台重複問答減少，評分與回訂同步走高。'
    },
    metricLabels: ['前台重複問答下降', '平台評分', '回訂提升'],
    faq: {
      question: '遊客只住一次，做碼有意義嗎？',
      answer:
        '有。住中的一次滿意會直接寫進評價，退房頁的好評引導與下次優惠碼，是把一次性客人變成回頭客的最短路徑。'
    }
  }
};

const JA_JP: Record<string, IndustryText> = {
  restaurant: {
    name: '飲食店',
    tagline:
      'テーブルに1つのコード。メニュー、看板料理の動画、特典、口コミまで読み込み後にまとめて提示。',
    uses: [
      {
        title: '卓立ポップ / メニューコード',
        desc: '季節メニューと看板料理のショート動画を表示。価格や写真の修正は管理画面から公開でき、印刷のやり直しは不要です。'
      },
      {
        title: 'レジ / 待ち合い',
        desc: '厨房の様子や会員限定セットの動画で、待ち時間をそのまま注文時間に変えます。'
      },
      {
        title: 'デリバリー封印 / 持ち帰り袋',
        desc: '読み込むと口コミ案内ページへ。割引券より率直なレビューのほうが客を呼び戻します。'
      }
    ],
    story: {
      title: 'モール内60席の店舗がメニューを動画化',
      challenge:
        '四半期ごとにメニューを印刷し直すコストが高く、写真だけでは看板料理の魅力が伝わりません。',
      action:
        '卓上コードを1つの集合ページに統一し、40秒の料理動画、セットメニュー、会員デー、待ち時間を同じ画面にまとめました。',
      result:
        'メニュー改訂は1週間から10分に短縮され、セット追加注文と会員デーの来店を同じレポートで確認できます。'
    },
    metricLabels: [
      'セット追加注文',
      'メニュー改訂の所要時間',
      '会員デーの来店倍率'
    ],
    faq: {
      question: '飲食店が最初に作るべきコードはどれですか。',
      answer:
        'まず卓上コードです。再注文への寄与が最も大きくなります。レジと封印のコードは口コミと再来店用で、次段階で追加すれば十分です。'
    }
  },
  retail: {
    name: '小売店',
    tagline:
      '棚に1つのコードで、使い方、デモ動画、アフターサポートをお客様のスマホに収めます。',
    uses: [
      {
        title: '棚端 / 値札',
        desc: '60秒のデモと仕様比較で、店員がいなくても魅力が伝わります。'
      },
      {
        title: 'レジ / レシート',
        desc: '読み込むと会員規約とポイント登録へ。使い捨てのレシートが再訪の入り口になります。'
      },
      {
        title: 'ウィンドウポスター / パップアップ',
        desc: '新作の着こなし動画と来店特典で、通りすがりの人にも連絡先を残してもらえます。'
      }
    ],
    story: {
      title: '雑貨チェーンが棚にデモ動画を置いた',
      challenge:
        '品揃えが多く店は人手不足。客は手に取り、迷い、戻していきます。',
      action:
        '単価の高いカテゴリにデモ動画の集合ページを用意し、棚端にコード、ページ末尾に見込み顧客フォームを設置。店舗ごとにコードを分けて集計しました。',
      result:
        '店員のいない時間帯の成約が伸び、使い方の問い合わせと返品が減りました。'
    },
    metricLabels: ['棚端の成約率', 'アフター問い合わせ', '会員登録倍率'],
    faq: {
      question: 'アプリがあるのに集合ページは必要ですか。',
      answer:
        '役割が違います。アプリは購買の完結に向き、集合ページは店内で読み込んだ直後の受け皿です。動画、説明、フォームを一画面にまとめられ、アプリ更新も強制インストールも不要です。'
    }
  },
  education: {
    name: '教育・スクール',
    tagline:
      '1つのコードに体験授業、講師、受講生の成果、申込フォームを集約します。',
    uses: [
      {
        title: '受付 / バンナー',
        desc: '体験授業の一場面教室の様子を先に視聴いただけるため、相談がスムーズになります。'
      },
      {
        title: '講座ポスター / チラシ',
        desc: '読み込むとカリキュラムと講師紹介、下部に申込フォーム。施策ごとにコードを分ければ集客元が判別できます。'
      },
      {
        title: '修了ポートフォリオ',
        desc: '受講生の成果動画を共有すれば、次の期の入会案内の素材になります。'
      }
    ],
    story: {
      title: 'キッズプログラミング教室がチラシを1つのコードに',
      challenge:
        'チラシを大量に配っても反応は薄く、問い合わせがどのイベント由来か分かりませんでした。',
      action:
        '紙面にはコード1つのみ。体験動画、受講生作品、申込フォームへ誘導し、各校舎と各イベントでコードを分けて発行しました。',
      result:
        'リードの流入元を初めて特定でき、無効なリードが減り、体験参加率が上がりました。'
    },
    metricLabels: ['リード獲得単価', '体験参加率', '判別可能な集客チャネル'],
    faq: {
      question: '入会期にどのチャネルが有効か素早く判断するには。',
      answer:
        'チャネルごとにQRコードを発行し、読み取り数、フォーム送信数、滞在時間を比較してください。1週間で成果の出る先へ予算を寄せられます。'
    }
  },
  realestate: {
    name: '不動産・住宅',
    tagline:
      '玄関先に1つのコード。間取り、モデルルーム動画、周辺環境をいつでも見返せます。',
    uses: [
      {
        title: 'セールスセンター / モデルルーム',
        desc: '間取り解説と内覧動画をその場で共有。帰宅後に家族と見返していただけます。'
      },
      {
        title: '囲い看板 / ゲート / 屋外',
        desc: '読み込むと物件ページと内見予約フォームへ。通りすがりがリードに変わります。'
      },
      {
        title: '家具ショールームのコーナー',
        desc: '施工事例と寸法情報で、店舗で決めきれない判断を夜に続きてもらえます。'
      }
    ],
    story: {
      title: '新築分譲で一度の見学をフォローにつなげた',
      challenge:
        '一度の見学では間取りの詳細が残りません。営業も再度接触する理由を見つけにくい状況でした。',
      action:
        '担当者から同じ集合ページを送付。間取り動画、モデルルーム写真、周辺情報、予約フォームをまとめ、誰が開きどれほど見たかを管理画面で確認しました。',
      result: '再訪問が増え、フォローが勘ではなく記録に基づくようになりました。'
    },
    metricLabels: ['再訪問率', 'ページ再訪率', '平均滞在時間'],
    faq: {
      question: '動画を一度見れば契約に至りますか。',
      answer:
        '狙いは初回成約ではなく再訪です。ページがお客様の端末に残り、営業は開封記録から適切なタイミングで連絡できます。連絡のタイミングは話術より重要です。'
    }
  },
  travel: {
    name: '旅行・宿泊',
    tagline:
      '鍵ケースに1つのコード。施設、ルート、食事、口コミをまとめて届けます。',
    uses: [
      {
        title: 'フロント / 鍵ケース',
        desc: '朝食時間、送迎、施設動画を確認いただけ、同じ説明を一日に八十回繰り返す日々から解放されます。'
      },
      {
        title: '観光地 / 美術館のポイント',
        desc: '解説動画と地図をアプリ不要で。去れば端末にも残りません。'
      },
      {
        title: 'チェックアウトアンケート',
        desc: '満足度を送ると次回特典がもらえます。不満は公開前に施設内で解消できます。'
      }
    ],
    story: {
      title: '山岳ペンションが道案内をやめた',
      challenge:
        '駐車場、朝食、トレイルのルートを毎日説明しても忘れられ、口コミには案内不足の指摘が並びました。',
      action:
        '鍵ケースにコードを印刷し、施設動画、トレイルルート、天気メモ、周辺飲食店を1ページに集約、下部に口コミ導線を置きました。',
      result: '同じ質問が減り、評価点と直販予約がともに伸びました。'
    },
    metricLabels: ['重複した質問', '掲載プラットフォーム評価', '直販再予約'],
    faq: {
      question: '滞在が数日ではコードは無駄では。',
      answer:
        'そうではありません。滞在中の満足は口コミに直結し、チェックアウト画面の次回特典は再訪への最も短い道です。'
    }
  }
};

const KO_KR: Record<string, IndustryText> = {
  restaurant: {
    name: '음식점',
    tagline:
      '테이블마다 하나의 코드로 메뉴, 대표 메뉴 영상, 혜택과 후기를 한꺼번에 전달합니다.',
    uses: [
      {
        title: '입간판 / 메뉴 코드',
        desc: '제철 메뉴와 대표 요리 짧은 영상을 보여 드립니다. 가격과 사진은 관리자에서 바로 반영되어 다시 인쇄할 필요가 없습니다.'
      },
      {
        title: '계산대 / 대기 공간',
        desc: '주방 모습과 멤버십 세트 영상을 보여 대기 시간 20분을 주문 시간으로 바꿉니다.'
      },
      {
        title: '포장 스티커 / 배달 봉투',
        desc: '후기 안내 페이지로 연결됩니다. 쿠폰보다 솔직한 리뷰 한 건이 단골을 더 잘 데려옵니다.'
      }
    ],
    story: {
      title: '60석 쇼핑몰 매장의 메뉴를 영상으로',
      challenge:
        '분기마다 메뉴판을 다시 인쇄하는 비용이 컸고, 사진만으로는 대표 메뉴의 맛을 설명할 수 없었습니다.',
      action:
        '모든 테이블 코드를 한 페이지로 모아 40초 요리 영상, 세트, 멤버십 데이, 대기 현황을 함께 올렸습니다.',
      result:
        '메뉴 개편이 1주일에서 10분으로 줄고, 세트 추가 주문과 멤버십 방문을 같은 리포트에서 확인합니다.'
    },
    metricLabels: [
      '세트 추가 주문',
      '메뉴 개편 소요 시간',
      '멤버십 데이 방문 배율'
    ],
    faq: {
      question: '음식점이 먼저 만들 코드는 무엇인가요.',
      answer:
        '테이블 코드가 우선입니다. 재주문 기여가 가장 큽니다. 계산대와 포장 스티커 코드는 후기와 재방문용이므로 그다음에 추가하시면 됩니다.'
    }
  },
  retail: {
    name: '소매 매장',
    tagline:
      '진열대 코드 하나로 사용법, 시연 영상, 사후 안내를 고객 휴대폰에 담습니다.',
    uses: [
      {
        title: '진열대 끝 / 가격표',
        desc: '60초 사용 시연과 사양 비교로 판매원이 옆에 없어도 특징이 전달됩니다.'
      },
      {
        title: '계산대 / 영수증',
        desc: '스캔하면 멤버십 가입과 적립 페이지로 이동해 버려지는 영수증이 재방문 입구가 됩니다.'
      },
      {
        title: '쇼윈도 포스터 / 팝업',
        desc: '신상품 스타일링 영상과 매장 방문 혜택을 보여 지나가던 고객도 연락처를 남깁니다.'
      }
    ],
    story: {
      title: '생활용품 체인, 진열대에 시연 영상을 올렸다',
      challenge:
        '상품은 많은데 직원은 부족하고, 고객은 집었다가 망설이고 다시 내려놓습니다.',
      action:
        '단가가 높은 카테고리에 시연 영상 모음 페이지를 만들고, 진열대 끝에 코드를 붙이고 마지막에 상담 신청 폼을 두며 매장별로 코드를 나눴습니다.',
      result: '직원이 없는 시간대 구매가 늘고 사용법 문의와 교환이 줄었습니다.'
    },
    metricLabels: ['진열대 구매 전환', '사후 문의 감소', '멤버십 가입 배율'],
    faq: {
      question: '앱이 있는데 모음 페이지가 또 필요할까요.',
      answer:
        '역할이 다릅니다. 앱은 구매 완결에, 모음 페이지는 매장에서 스캔한 직후의 콘텐츠 받침에 적합합니다. 영상, 설명, 폼을 한 화면에 담고 앱 심사 없이 수정할 수 있습니다.'
    }
  },
  education: {
    name: '교육·학원',
    tagline:
      '코드 하나로 체험 수업, 강사진, 수강생 결과물, 신청 폼을 모읍니다.',
    uses: [
      {
        title: '접수대 / 배너',
        desc: '체험 수업 일부와 교실 풍경을 먼저 보여 드리면 상담이 훨씬 수월해집니다.'
      },
      {
        title: '강의 포스터 / 전단',
        desc: '커리큘럼과 강사진 페이지로 연결되고 아래에 신청 폼을 둡니다. 페인마다 코드를 나누면 유입 채널을 구분할 수 있습니다.'
      },
      {
        title: '수료 포트폴리오',
        desc: '수강생 결과물 영상을 공유하면 다음 기수 모집 자료가 됩니다.'
      }
    ],
    story: {
      title: '코딩 학원이 전단을 코드 하나로 바꿨다',
      challenge:
        '전단을 수백 장 뿌려도 반응이 낮고, 문의가 어떤 행사에서 왔는지 알 수 없었습니다.',
      action:
        '종이에는 코드 하나만 두고 체험 영상, 수강생 작품, 신청 폼으로 연결했습니다. 캠퍼스와 행사마다 코드를 따로 발급했습니다.',
      result:
        '리드 유입처를 처음으로 확인했고 무효 리드가 줄고 체험 참석율이 올랐습니다.'
    },
    metricLabels: ['리드 단가', '체험 참석율', '구분 가능한 채널'],
    faq: {
      question: '모집 시즌에 어떤 채널이 효과적인지 어떻게 아나요.',
      answer:
        '채널별 QR 코드를 발급하고 스캔 수, 폼 제출 수, 체류 시간을 비교하면 됩니다. 일주일이면 성과가 나는 곳에 예산을 몰아줄 수 있습니다.'
    }
  },
  realestate: {
    name: '부동산·인테리어',
    tagline:
      '문패에 코드 하나로 평면도, 쇼룸 영상, 주변 환경을 언제든 다시 보게 합니다.',
    uses: [
      {
        title: '모델하우스 / 견본주택',
        desc: '평면 설명과 둘러보기 영상을 그 자리에서 공유해 퇴장 후에도 가족과 다시 봅니다.'
      },
      {
        title: '가림막 / 게이트 / 옥외',
        desc: '프로젝트 소개와 방문 예약 폼으로 연결되어 지나가던 한 번이 리드가 됩니다.'
      },
      {
        title: '가구 매장 코너',
        desc: '시공 사례와 치수 정보로 매장에서 끝내지 못한 결정을 저녁에 이어갑니다.'
      }
    ],
    story: {
      title: '신규 분양, 보고 끝나던 방문을 후속 관리로',
      challenge:
        '한 번의 방문으로는 평면 세부 사항을 기억하지 못하고, 상담원은 다시 연락할 명분이 부족했습니다.',
      action:
        '상담원이 같은 모음 페이지를 보냅니다. 평면 영상, 쇼룸 사진, 주변 환경, 예약 폼을 한곳에 모으고 누가 열고 얼마를 봤는지 관리자에서 확인했습니다.',
      result:
        '재방문이 늘고 후속 연락이 감이 아니라 기록에 근거하게 되었습니다.'
    },
    metricLabels: ['재방문 증가', '페이지 재방문율', '평균 체류 시간'],
    faq: {
      question: '영상을 한 번 보면 계약으로 이어지나요.',
      answer:
        '목표는 당일 계약이 아니라 재방문입니다. 페이지가 고객 휴대폰에 남고 상담원은 열람 기록으로 알맞은 시점에 연락할 수 있습니다. 화법보다 시점이 중요합니다.'
    }
  },
  travel: {
    name: '여행·숙박',
    tagline:
      '객실 열쇠 고리에 코드 하나로 시설, 동선, 식사, 후기를 한곳에 담습니다.',
    uses: [
      {
        title: '프론트 / 열쇠 카드',
        desc: '조식 시간, 셔틀, 시설 영상을 고객이 직접 확인해 같은 안내를 하루 여든 번 반복하지 않습니다.'
      },
      {
        title: '관광지 / 전시 포인트',
        desc: '해설 영상과 동선도를 앱 설치 없이 제공합니다.'
      },
      {
        title: '체크아웃 설문',
        desc: '후기를 남기면 다음 이용 혜택을 드리고, 불만은 공개 전에 시설 안에서 먼저 해결됩니다.'
      }
    ],
    story: {
      title: '산속 펜션이 길 안내를 그만뒀다',
      challenge:
        '주차, 조식, 트레일 경로를 매일 설명해도 기억되지 않았고, 후기에는 안내가 불분명하다는 말이 반복됐습니다.',
      action:
        '열쇠 고리에 코드를 인쇄하고 시설 영상, 트레일 경로, 날씨 안내, 주변 식당을 한 페이지로 모으고 끝에 후기 연결을 뒀습니다.',
      result: '반복 문의가 줄고 평점과 직예약이 함께 올랐습니다.'
    },
    metricLabels: ['반복 문의 감소', '플랫폼 평점', '직예약 재구매'],
    faq: {
      question: '며칠만 머무는 고객에게 코드가 의미가 있나요.',
      answer:
        '머무는 기간이 짧아도 의미는 있습니다. 체류 중의 만족은 곧 후기로 이어지고, 체크아웃 화면의 재방문 혜택은 두 번째 예약으로 가는 가장 짧은 길입니다.'
    }
  }
};

const INDUSTRY_META: Record<string, { badge: string; metricValues: string[] }> =
  {
    restaurant: { badge: 'F&B', metricValues: ['+38%', '10min', '2.1×'] },
    retail: { badge: 'RTL', metricValues: ['+26%', '-31%', '1.8×'] },
    education: { badge: 'EDU', metricValues: ['-37%', '+45%', '3'] },
    realestate: { badge: 'RES', metricValues: ['+29%', '62%', '4.5min'] },
    travel: { badge: 'TRV', metricValues: ['-48%', '4.8', '+22%'] }
  };

export interface IndustryUi {
  usesTitle: string;
  storyTitle: string;
  challenge: string;
  action: string;
  result: string;
  metricsTitle: string;
  faqTitle: string;
  experience: string;
  picker: string;
  empty: string;
}

const UI: Record<string, IndustryUi> = {
  zh_CN: {
    usesTitle: '常见贴码位',
    storyTitle: '一个真实场景',
    challenge: '原来的问题',
    action: '换成码之后',
    result: '看到的变化',
    metricsTitle: '关键变化',
    faqTitle: '常被问到',
    experience: '去体验站看同款',
    picker: '选择行业',
    empty: '暂无该行业内容'
  },
  zh_TW: {
    usesTitle: '常見貼碼位',
    storyTitle: '一個真實場景',
    challenge: '原本的問題',
    action: '換成碼之後',
    result: '看到的變化',
    metricsTitle: '關鍵變化',
    faqTitle: '常被問到',
    experience: '到體驗站看同款',
    picker: '選擇行業',
    empty: '暫無該行業內容'
  },
  en_US: {
    usesTitle: 'Where the code goes',
    storyTitle: 'A real setup',
    challenge: 'Before',
    action: 'After the switch',
    result: 'What changed',
    metricsTitle: 'What moved',
    faqTitle: 'Common question',
    experience: 'See it in the demo',
    picker: 'Choose an industry',
    empty: 'No content yet'
  },
  es_ES: {
    usesTitle: 'Dónde se coloca el código',
    storyTitle: 'Un caso real',
    challenge: 'Antes',
    action: 'Después del cambio',
    result: 'Qué cambió',
    metricsTitle: 'Qué se movió',
    faqTitle: 'Pregunta frecuente',
    experience: 'Verlo en el demo',
    picker: 'Elegir sector',
    empty: 'Sin contenido'
  },
  ja_JP: {
    usesTitle: 'コードを置く場所',
    storyTitle: '実際の事例',
    challenge: '以前の課題',
    action: '切り替え後',
    result: '変化したこと',
    metricsTitle: '動いた指標',
    faqTitle: 'よくある質問',
    experience: 'デモで見る',
    picker: '業種を選択',
    empty: 'コンテンツなし'
  },
  ko_KR: {
    usesTitle: '코드를 두는 자리',
    storyTitle: '실제 사례',
    challenge: '이전의 문제',
    action: '바꾼 뒤',
    result: '변화된 점',
    metricsTitle: '움직인 지표',
    faqTitle: '자주 묻는 질문',
    experience: '데모에서 보기',
    picker: '업종 선택',
    empty: '콘텐츠 없음'
  }
};

const TEXT_BY_LANG: Record<string, Record<string, IndustryText>> = {
  [Language.ZH_CN]: ZH_CN,
  [Language.ZH_TW]: ZH_TW,
  [Language.EN_US]: EN_US,
  [Language.ES_ES]: ES_ES,
  [Language.JA_JP]: JA_JP,
  [Language.KO_KR]: KO_KR
};

export interface IndustryView {
  id: string;
  badge: string;
  name: string;
  tagline: string;
  uses: IndustryUse[];
  story: IndustryStory;
  metrics: Array<{ value: string; label: string }>;
  faq: { question: string; answer: string };
}

export function getIndustries(lang: string): IndustryView[] {
  const texts = TEXT_BY_LANG[lang] || TEXT_BY_LANG[Language.ZH_CN];
  return INDUSTRY_IDS.map((id) => {
    const text = texts[id] || ZH_CN[id];
    const meta = INDUSTRY_META[id];
    if (!text) return null;
    return {
      id,
      badge: meta.badge,
      name: text.name,
      tagline: text.tagline,
      uses: text.uses,
      story: text.story,
      metrics: text.metricLabels.map((label, index) => ({
        value: meta.metricValues[index] || '',
        label
      })),
      faq: text.faq
    };
  }).filter(Boolean) as IndustryView[];
}

export function getIndustryUi(lang: string): IndustryUi {
  return UI[lang] || UI[Language.ZH_CN];
}
