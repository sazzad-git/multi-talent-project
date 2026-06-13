import {
  ConversationType,
  MessageStatus,
  MessageType,
  OrderStatus,
  Prisma,
  PrismaClient,
  ServiceStatus,
  TransactionDirection,
  TransactionStatus,
  TransactionType,
  WithdrawalStatus,
} from '@prisma/client';


import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();
const DEV_PASSWORD = '12345678';
const DEV_MUSICIAN_EMAIL =
  process.env.DEV_MUSICIAN_EMAIL ?? 'musician@gmail.com';
const DEV_ARTIST_EMAIL = process.env.DEV_ARTIST_EMAIL ?? 'artist@gmail.com';

async function hasTable(tableName: string) {
  const rows = await prisma.$queryRawUnsafe<Array<{ table_name: string | null }>>(
    `SELECT to_regclass('public.${tableName}')::text AS table_name`,
  );
  return Boolean(rows?.[0]?.table_name);
}

async function ensureUser(input: {
  email: string;
  username: string;
  name: string;
  first_name: string;
  last_name: string;
  type: 'musician' | 'artist' | 'admin';
  hashedPassword: string;
}) {
  return prisma.user.upsert({
    where: { email: input.email },
    update: {
      username: input.username,
      name: input.name,
      first_name: input.first_name,
      last_name: input.last_name,
      type: input.type,
      status: 1,
      email_verified_at: new Date(),
      password: input.hashedPassword,
    },
    create: {
      email: input.email,
      username: input.username,
      name: input.name,
      first_name: input.first_name,
      last_name: input.last_name,
      type: input.type,
      status: 1,
      email_verified_at: new Date(),
      password: input.hashedPassword,
      skils: [],
      instrument: [],
      language: [],
      experiences: [],
      certificates: [],
    },
  });
}

async function ensureWallet(userId: string) {
  return prisma.wallet.upsert({
    where: { user_id: userId },
    update: {
      currency: 'usd',
      available_for_withdraw: new Prisma.Decimal(0),
      pending_clearance: new Prisma.Decimal(0),
      total_earnings: new Prisma.Decimal(0),
      total_withdrawal: new Prisma.Decimal(0),
    },
    create: {
      user_id: userId,
      currency: 'usd',
      available_for_withdraw: new Prisma.Decimal(0),
      pending_clearance: new Prisma.Decimal(0),
      total_earnings: new Prisma.Decimal(0),
      total_withdrawal: new Prisma.Decimal(0),
    },
  });
}

async function ensureService(input: {
  userId: string;
  title: string;
  basic_price: number;
  standard_price: number;
  premium_price: number;
  category: string;
  tags: string[];
}) {
  const existing = await prisma.service.findFirst({
    where: {
      user_id: input.userId,
      title: input.title,
    },
  });

  if (existing) {
    return prisma.service.update({
      where: { id: existing.id },
      data: {
        publish: true,
        status: ServiceStatus.Active,
      },
    });
  }

  return prisma.service.create({
    data: {
      user_id: input.userId,
      title: input.title,
      description: `Development seed service: ${input.title}`,
      category: input.category,
      tags: input.tags,
      thumbnails: [],
      audio_demos: [],
      extra_services: [],
      faqs: [],
      buyer_requirements: [
        {
          key: 'reference',
          label: 'Reference Track',
          required: true,
        },
      ],
      basic_price: input.basic_price,
      basic_description: 'Basic package',
      basic_duration: '30s',
      basic_delivery_time: '3 days',
      basic_number_of_revisions: '1',
      basic_hq_audio: true,
      basic_backing_track_sync: false,
      basic_priority_support: false,
      standard_price: input.standard_price,
      standard_description: 'Standard package',
      standard_duration: '60s',
      standard_delivery_time: '5 days',
      standard_number_of_revisions: '2',
      standard_hq_audio: true,
      standard_backing_track_sync: true,
      standard_priority_support: false,
      premium_price: input.premium_price,
      premium_description: 'Premium package',
      premium_duration: '90s',
      premium_delivery_time: '7 days',
      premium_number_of_revisions: '3',
      premium_hq_audio: true,
      premium_backing_track_sync: true,
      premium_priority_support: true,
      publish: true,
      status: ServiceStatus.Active,
    },
  });
}

async function ensureOrder(input: {
  order_number: string;
  service_owner_id: string;
  order_user_id: string;
  service_id: string;
  package_name: string;
  price: number;
  status: OrderStatus;
  payment_status: string;
  created_at: Date;
  completed_at?: Date;
}) {
  const existing = await prisma.order.findFirst({
    where: { order_number: input.order_number },
  });

  const subtotal = input.price;
  const service_fee = 0;
  const tax = 0;
  const total = subtotal + service_fee + tax;

  const payload = {
    order_number: input.order_number,
    service_owner_id: input.service_owner_id,
    order_user_id: input.order_user_id,
    service_id: input.service_id,
    package_name: input.package_name,
    price: input.price,
    delivery_time: '3 days',
    revisions: 2,
    track_quantity: 1,
    extra_services: [],
    subtotal,
    service_fee,
    tax,
    total,
    platform_fee: 20,
    is_requirements_pending: false,
    upload_reference_tracks: [],
    payment_status: input.payment_status,
    payment_gateway: input.payment_status === 'completed' ? 'stripe' : null,
    payment_date: input.payment_status === 'completed' ? input.created_at : null,
    status: input.status,
    order_completed_date: input.completed_at ?? null,
  };

  if (existing) {
    return prisma.order.update({
      where: { id: existing.id },
      data: payload,
    });
  }

  return prisma.order.create({
    data: {
      ...payload,
      created_at: input.created_at,
    },
  });
}

async function ensureConversation(input: {
  orderId: string;
  serviceId: string;
  creatorId: string;
  participantId: string;
}) {
  const existing = await prisma.conversation.findFirst({
    where: { order_id: input.orderId },
  });

  if (existing) {
    return prisma.conversation.update({
      where: { id: existing.id },
      data: {
        creator_id: input.creatorId,
        participant_id: input.participantId,
        service_id: input.serviceId,
        type: ConversationType.order_page,
      },
    });
  }

  return prisma.conversation.create({
    data: {
      order_id: input.orderId,
      service_id: input.serviceId,
      creator_id: input.creatorId,
      participant_id: input.participantId,
      type: ConversationType.order_page,
    },
  });
}

async function ensureMessage(input: {
  conversationId: string;
  senderId: string;
  receiverId: string;
  message: string;
  messageType: MessageType;
  metadata?: Prisma.InputJsonValue;
}) {
  const existing = await prisma.message.findFirst({
    where: {
      conversation_id: input.conversationId,
      sender_id: input.senderId,
      receiver_id: input.receiverId,
      message: input.message,
      message_type: input.messageType,
    },
  });

  if (existing) {
    return existing;
  }

  return prisma.message.create({
    data: {
      conversation_id: input.conversationId,
      sender_id: input.senderId,
      receiver_id: input.receiverId,
      message: input.message,
      status: MessageStatus.DELIVERED,
      message_type: input.messageType,
      metadata: input.metadata ?? undefined,
    },
  });
}

async function ensureTransaction(input: {
  user_id: string;
  wallet_id: string;
  order_id?: string;
  type: TransactionType;
  direction: TransactionDirection;
  amount: number;
  status: TransactionStatus;
  reference_id: string;
  description: string;
}) {
  const existing = await prisma.transaction.findFirst({
    where: {
      user_id: input.user_id,
      type: input.type,
      reference_id: input.reference_id,
      status: input.status,
    },
  });

  if (existing) {
    return existing;
  }

  return prisma.transaction.create({
    data: {
      user_id: input.user_id,
      wallet_id: input.wallet_id,
      order_id: input.order_id,
      type: input.type,
      direction: input.direction,
      amount: new Prisma.Decimal(input.amount),
      status: input.status,
      reference_id: input.reference_id,
      description: input.description,
    },
  });
}

async function main() {
  console.log('Starting development seed...');

  const hashedPassword = await bcrypt.hash(DEV_PASSWORD, 10);

  const adminEmail = process.env.SYSTEM_EMAIL;
  const adminUsername = process.env.SYSTEM_USERNAME ?? 'admin';
  const adminPassword = process.env.SYSTEM_PASSWORD;

  if (adminEmail && adminPassword) {
    await ensureUser({
      email: adminEmail,
      username: adminUsername,
      name: 'Admin User',
      first_name: 'Admin',
      last_name: 'User',
      type: 'admin',
      hashedPassword: await bcrypt.hash(adminPassword, 10),
    });
  }

  const musician = await ensureUser({
    email: DEV_MUSICIAN_EMAIL,
    username: 'dev_musician',
    name: 'Dev Musician',
    first_name: 'Dev',
    last_name: 'Musician',
    type: 'musician',
    hashedPassword,
  });

  const artist = await ensureUser({
    email: DEV_ARTIST_EMAIL,
    username: 'dev_artist',
    name: 'Dev Artist',
    first_name: 'Dev',
    last_name: 'Artist',
    type: 'artist',
    hashedPassword,
  });

  const musicianWallet = await ensureWallet(musician.id);
  await ensureWallet(artist.id);

  const platformFee = await prisma.platformFee.findFirst();
  if (!platformFee) {
    await prisma.platformFee.create({
      data: {
        platform_fee: new Prisma.Decimal(20),
        artist_platform_fee: new Prisma.Decimal(10),
        musician_platform_fee: new Prisma.Decimal(10),
        minimum_withdrawal_amount: new Prisma.Decimal(50),
        clearance_time: 7,
        refund_time: 7,
        auto_payout: false,
      },
    });
  }

  const services = await Promise.all([
    ensureService({
      userId: musician.id,
      title: 'DEV - Vocal Recording Pro',
      basic_price: 60,
      standard_price: 120,
      premium_price: 180,
      category: 'vocal',
      tags: ['vocal', 'recording', 'dev'],
    }),
    ensureService({
      userId: musician.id,
      title: 'DEV - Guitar Session',
      basic_price: 50,
      standard_price: 100,
      premium_price: 150,
      category: 'guitar',
      tags: ['guitar', 'session', 'dev'],
    }),
    ensureService({
      userId: musician.id,
      title: 'DEV - Song Mixing',
      basic_price: 80,
      standard_price: 160,
      premium_price: 240,
      category: 'mixing',
      tags: ['mix', 'master', 'dev'],
    }),
  ]);

  const now = new Date();
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86400000);

  const orders = await Promise.all([
    ensureOrder({
      order_number: 'DEV-ORD-1001',
      service_owner_id: musician.id,
      order_user_id: artist.id,
      service_id: services[0].id,
      package_name: 'basic',
      price: 60,
      status: OrderStatus.in_progress,
      payment_status: 'completed',
      created_at: daysAgo(2),
    }),
    ensureOrder({
      order_number: 'DEV-ORD-1002',
      service_owner_id: musician.id,
      order_user_id: artist.id,
      service_id: services[1].id,
      package_name: 'standard',
      price: 100,
      status: OrderStatus.delivered,
      payment_status: 'completed',
      created_at: daysAgo(3),
    }),
    ensureOrder({
      order_number: 'DEV-ORD-1003',
      service_owner_id: musician.id,
      order_user_id: artist.id,
      service_id: services[2].id,
      package_name: 'premium',
      price: 240,
      status: OrderStatus.completed,
      payment_status: 'completed',
      created_at: daysAgo(12),
      completed_at: daysAgo(10),
    }),
    ensureOrder({
      order_number: 'DEV-ORD-1004',
      service_owner_id: musician.id,
      order_user_id: artist.id,
      service_id: services[0].id,
      package_name: 'basic',
      price: 60,
      status: OrderStatus.completed,
      payment_status: 'completed',
      created_at: daysAgo(3),
      completed_at: daysAgo(2),
    }),
    ensureOrder({
      order_number: 'DEV-ORD-1005',
      service_owner_id: musician.id,
      order_user_id: artist.id,
      service_id: services[1].id,
      package_name: 'standard',
      price: 100,
      status: OrderStatus.cancelled,
      payment_status: 'pending',
      created_at: daysAgo(1),
      completed_at: daysAgo(1),
    }),
  ]);

  for (const order of orders) {
    const service = services.find((s) => s.id === order.service_id);
    if (!service) continue;

    const conversation = await ensureConversation({
      orderId: order.id,
      serviceId: service.id,
      creatorId: artist.id,
      participantId: musician.id,
    });

    await ensureMessage({
      conversationId: conversation.id,
      senderId: artist.id,
      receiverId: musician.id,
      message: `Requirements for ${order.order_number}`,
      messageType: MessageType.REQUIREMENTS,
      metadata: {
        order_id: order.id,
        order_number: order.order_number,
      },
    });

    await ensureMessage({
      conversationId: conversation.id,
      senderId: musician.id,
      receiverId: artist.id,
      message: `Update from seller on ${order.order_number}`,
      messageType: MessageType.TEXT,
      metadata: {
        order_id: order.id,
      },
    });

    if (
      order.status === OrderStatus.delivered ||
      order.status === OrderStatus.completed
    ) {
      await ensureMessage({
        conversationId: conversation.id,
        senderId: musician.id,
        receiverId: artist.id,
        message: `Delivery submitted for ${order.order_number}`,
        messageType: MessageType.DELIVERY,
        metadata: {
          order_id: order.id,
        },
      });
    }

    if (order.status === OrderStatus.completed) {
      await ensureMessage({
        conversationId: conversation.id,
        senderId: artist.id,
        receiverId: musician.id,
        message: `Delivery accepted for ${order.order_number}`,
        messageType: MessageType.DELIVERY_ACCEPTED,
        metadata: {
          order_id: order.id,
        },
      });
    }
  }

  // Seed representative wallet transactions for completed orders.
  for (const order of orders.filter((o) => o.status === OrderStatus.completed)) {
    await ensureTransaction({
      user_id: musician.id,
      wallet_id: musicianWallet.id,
      order_id: order.id,
      type: TransactionType.ORDER_PAYMENT,
      direction: TransactionDirection.CREDIT,
      amount: order.price,
      status: TransactionStatus.COMPLETED,
      reference_id: order.id,
      description: 'Order earnings added to pending clearance',
    });
  }

  // Seed one pending withdrawal request for admin/process APIs.
  const hasWithdrawals = await hasTable('withdrawals');
  if (hasWithdrawals) {
    const existingWithdrawal = await prisma.withdrawalRequest.findFirst({
      where: {
        user_id: musician.id,
        status: WithdrawalStatus.PENDING,
        amount: new Prisma.Decimal(100),
      },
    });

    if (!existingWithdrawal) {
      const request = await prisma.withdrawalRequest.create({
        data: {
          user_id: musician.id,
          amount: new Prisma.Decimal(100),
        
          status: WithdrawalStatus.PENDING,
        },
      });

      await ensureTransaction({
        user_id: musician.id,
        wallet_id: musicianWallet.id,
        type: TransactionType.WALLET_WITHDRAW,
        direction: TransactionDirection.DEBIT,
        amount: 100,
        status: TransactionStatus.PENDING,
        reference_id: request.id,
        description: 'Wallet withdrawal request created',
      });
    }
  } else {
    console.warn(
      'Skipping withdrawal seed: table "public.withdrawals" does not exist in current database.',
    );
  }

  console.log('Development seed completed.');
  console.log('Users:');
  console.log(`- ${DEV_MUSICIAN_EMAIL} / 12345678`);
  console.log(`- ${DEV_ARTIST_EMAIL} / 12345678`);
}

main()
  .catch((e) => {
    console.error('Development seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
