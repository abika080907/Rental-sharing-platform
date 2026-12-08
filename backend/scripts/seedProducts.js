require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const Product = require('../models/Product');
const User = require('../models/User');

const sampleProducts = [
  {
    key: 'rentloop-sample-furniture-chair',
    name: 'Sculpted lounge chair',
    description: 'A beautifully kept accent chair for a living room refresh, a photo shoot, or a cozy reading corner.',
    category: 'Furniture',
    imageUrl: 'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 24,
    location: 'Brooklyn, NY',
    rating: 4.9
  },
  {
    key: 'rentloop-sample-furniture-sideboard',
    name: 'Oak console sideboard',
    description: 'A warm oak sideboard that works beautifully for dinner parties, pop-up displays, or extra storage during a move.',
    category: 'Furniture',
    imageUrl: 'https://images.unsplash.com/photo-1499933374294-4584851497cc?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 28,
    location: 'Brooklyn, NY',
    rating: 4.8
  },
  {
    key: 'rentloop-sample-electronics-camera',
    name: 'Mirrorless travel camera',
    description: 'A compact camera kit for weekend trips, celebrations, and learning your way around photography.',
    category: 'Electronics',
    imageUrl: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 38,
    location: 'Brooklyn, NY',
    rating: 4.8
  },
  {
    key: 'rentloop-sample-electronics-projector',
    name: 'Portable cinema projector',
    description: 'A bright, easy-to-set-up projector for backyard movie nights, presentations, and cozy weekend screenings.',
    category: 'Electronics',
    imageUrl: 'https://images.unsplash.com/photo-1528395874238-34ebe249b3f2?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 31,
    location: 'Manhattan, NY',
    rating: 4.7
  },
  {
    key: 'rentloop-sample-fashion-eveningwear',
    name: 'Eveningwear, ready for a night out',
    description: 'A thoughtfully chosen outfit for a wedding, dinner, or special occasion. Message the owner to confirm sizing.',
    category: 'Fashion',
    imageUrl: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 19,
    location: 'Queens, NY',
    rating: 4.7
  },
  {
    key: 'rentloop-sample-fashion-formalwear',
    name: 'Champagne occasion dress',
    description: 'A polished occasion dress for a wedding, celebration, or special evening. Confirm sizing before booking.',
    category: 'Fashion',
    imageUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 24,
    location: 'Manhattan, NY',
    rating: 4.8
  },
  {
    key: 'rentloop-sample-books-weekend-bundle',
    name: 'Weekend reading bundle',
    description: 'A hand-picked stack of novels and coffee-table books to borrow for a slow weekend at home.',
    category: 'Books',
    imageUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 5,
    location: 'Manhattan, NY',
    rating: 4.9
  },
  {
    key: 'rentloop-sample-books-art-library',
    name: 'Creative coffee-table book set',
    description: 'A curated bundle of art, interiors, and photography books for a weekend project or a relaxed afternoon.',
    category: 'Books',
    imageUrl: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 7,
    location: 'Brooklyn, NY',
    rating: 4.8
  },
  {
    key: 'rentloop-sample-sports-camping-kit',
    name: 'Two-person camping kit',
    description: 'A trail-ready tent and sleeping kit for a first camping trip or an easy weekend outdoors.',
    category: 'Sports Equipment',
    imageUrl: 'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 22,
    location: 'Queens, NY',
    rating: 4.8
  },
  {
    key: 'rentloop-sample-sports-road-bike',
    name: 'City-ready road bicycle',
    description: 'A lightweight road bike for exploring the boroughs, commuting for a few days, or a weekend ride.',
    category: 'Sports Equipment',
    imageUrl: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 27,
    location: 'Queens, NY',
    rating: 4.9
  },
  {
    key: 'rentloop-sample-music-acoustic-guitar',
    name: 'Acoustic guitar',
    description: 'A comfortable steel-string guitar for practice, a small gathering, or trying out a new hobby.',
    category: 'Musical Instruments',
    imageUrl: 'https://images.unsplash.com/photo-1525201548942-d8732f6617a0?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 16,
    location: 'Brooklyn, NY',
    rating: 4.9
  },
  {
    key: 'rentloop-sample-music-keyboard',
    name: '88-key digital piano',
    description: 'A full-size digital piano with weighted keys for practice, lessons, rehearsals, and small performances.',
    category: 'Musical Instruments',
    imageUrl: 'https://images.unsplash.com/photo-1520523839897-bd0b52f945a0?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 34,
    location: 'Brooklyn, NY',
    rating: 4.8
  },
  {
    key: 'rentloop-sample-rooms-guest-suite',
    name: 'Sunlit guest suite',
    description: 'A quiet, comfortable room for a short city visit. Confirm dates and house details with the owner.',
    category: 'Rooms and Properties',
    imageUrl: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 92,
    location: 'Manhattan, NY',
    rating: 4.8
  },
  {
    key: 'rentloop-sample-events-tableware',
    name: 'Gather-together table setting',
    description: 'A coordinated tableware and linen set for birthdays, dinner parties, and celebrations at home.',
    category: 'Event Supplies',
    imageUrl: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 32,
    location: 'Queens, NY',
    rating: 4.9
  },
  {
    key: 'rentloop-sample-events-lighting',
    name: 'Warm event lighting set',
    description: 'A coordinated set of warm LED string lights and lanterns to make a small celebration feel special.',
    category: 'Event Supplies',
    imageUrl: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1000&q=85',
    pricePerDay: 18,
    location: 'Brooklyn, NY',
    rating: 4.8
  }
];

async function seedProducts() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in backend/.env.');
  const ownsConnection = mongoose.connection.readyState === 0;
  if (ownsConnection) await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });

  try {
    const owner = await User.findOne({ role: 'admin', isActive: true }).sort({ createdAt: 1 });
    if (!owner) throw new Error('No active Admin account found. Configure ADMIN_EMAIL and ADMIN_PASSWORD first.');

    await Product.init();
    for (const sample of sampleProducts) {
      const { key, ...fields } = sample;
      await Product.findOneAndUpdate(
        { seedKey: key },
        { $set: { ...fields, seedKey: key, owner: owner._id, isAvailable: true, isApproved: true, isSample: true } },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      );
    }
    console.log(`Seeded ${sampleProducts.length} RentLoop sample listings to MongoDB with RentLoop Admin ownership.`);
    return sampleProducts.length;
  } finally {
    if (ownsConnection && mongoose.connection.readyState) await mongoose.disconnect();
  }
}

module.exports = seedProducts;

if (require.main === module) {
  seedProducts()
    .catch((error) => {
      console.error(`Unable to seed sample listings: ${error.message}`);
      process.exitCode = 1;
    })
    .finally(async () => {
      if (mongoose.connection.readyState) await mongoose.disconnect();
    });
}
