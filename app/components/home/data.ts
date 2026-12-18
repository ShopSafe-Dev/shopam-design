/**
 * Landing-page illustrations only. These are NOT real listings: no shop names, prices, ratings or review counts,
 * so nothing here can be read as a claim about a real product or shop. Every card links to a real search.
 */
export interface TrendingProduct {
  id: number;
  name: string;
  image: string;
  category: string;
}

export interface HomeCategory {
  label: string;
  slug: string;
  image: string;
}

export interface VendorCard {
  image: string;
  /** A kind of shop (illustration), not a real shop's name. */
  name: string;
  tag: string;
}

/* All locally available product photography — used for the floating hero,
   vendor spotlight and customer collage until real photos are supplied. */
export const galleryImages = [
  '/images/products/fashion.jpg',
  '/images/products/wireless-earbuds.jpg',
  '/images/products/smartwatch.jpg',
  '/images/products/handbad.jpg',
  '/images/products/shoes-black.jpg',
  '/images/products/speaker.jpg',
  '/images/products/backpack.jpg',
  '/images/products/phone.png',
  '/images/products/lamp.jpg',
  '/images/products/bottle.jpg',
  '/images/products/sneakers-white.png',
  '/images/products/sneakers-orange.jpg',
  '/images/products/camera.jpg',
  '/images/products/controller.jpg',
  '/images/products/book.png',
  '/images/products/boots.jpg',
  '/images/products/hair.jpg',
  '/images/products/fruits.jpg',
  '/images/products/chicken.jpg',
  '/images/products/food.jpg',
  '/images/products/girl.jpg',
];

export const trendingProducts: TrendingProduct[] = [
  { id: 1, name: 'Wireless Earbuds', category: 'Gadgets', image: '/images/products/wireless-earbuds.jpg' },
  { id: 2, name: 'Ankara Dress', category: 'Fashion', image: '/images/products/fashion.jpg' },
  { id: 3, name: 'Smart Watch', category: 'Gadgets', image: '/images/products/smartwatch.jpg' },
  { id: 4, name: 'Leather Handbag', category: 'Accessories', image: '/images/products/handbad.jpg' },
  { id: 5, name: 'Running Shoes', category: 'Shoes', image: '/images/products/shoes-black.jpg' },
  { id: 6, name: 'Bluetooth Speaker', category: 'Gadgets', image: '/images/products/speaker.jpg' },
  { id: 7, name: 'Laptop Backpack', category: 'Bags', image: '/images/products/backpack.jpg' },
  { id: 8, name: 'Phone Case', category: 'Accessories', image: '/images/products/phone.png' },
  { id: 9, name: 'Desk Lamp', category: 'Home', image: '/images/products/lamp.jpg' },
  { id: 10, name: 'Water Bottle', category: 'Fitness', image: '/images/products/bottle.jpg' },
];

export const homeCategories: HomeCategory[] = [
  { label: 'Home & Living', slug: 'home_living', image: '/images/products/lamp.jpg' },
  { label: 'Beauty', slug: 'beauty_hair_personal_care', image: '/images/products/hair.jpg' },
  { label: 'Accessories', slug: 'accessories', image: '/images/products/handbad.jpg' },
  { label: 'Men', slug: 'mens_fashion', image: '/images/shopam pictures/men wear.jpg' },
  { label: 'Women', slug: 'womens_fashion', image: '/images/shopam pictures/womenwears.jpg' },
  { label: 'Baby & Kids', slug: 'baby_kids', image: '/images/shopam pictures/babytoys.jpg' },
  { label: 'Food & Drinks', slug: 'food_drinks', image: '/images/products/fruits.jpg' },
];

export interface FloatingProduct {
  id: number;
  name: string;
  image: string;
  tag?: string;
}

export const floatingProductSets: FloatingProduct[][] = [
  // Set 1
  [
    { id: 1, name: 'Air Retro High', image: '/images/products/sneakers-orange.jpg', tag: 'Sneakers' },
    { id: 2, name: 'Clothes', image: '/images/shopam pictures/clothing lines.jpg', tag: 'Clothing' },
    { id: 3, name: 'Traditional Soups', image: '/images/shopam pictures/soupdishes.jpg', tag: 'Dishes' },
    { id: 4, name: 'Leather Tote', image: '/images/products/handbad.jpg', tag: 'Fashion' },
    { id: 5, name: 'Moisturizer', image: '/images/shopam pictures/ladiesskincare.jpg', tag: 'Beauty' },
  ],
  // Set 2
  [
    { id: 6, name: 'Nordic Lamp', image: '/images/products/lamp.jpg', tag: 'Home' },
    { id: 7, name: 'Ankara Gown', image: '/images/products/fashion.jpg', tag: 'Fashion' },
    { id: 8, name: 'Face Care', image: '/images/shopam pictures/makeup.jpg', tag: 'Beauty' },
    { id: 9, name: 'SpeedRunner X', image: '/images/products/shoes-black.jpg', tag: 'Footwear' },
    { id: 10, name: 'Hydro Thermo', image: '/images/products/bottle.jpg', tag: 'Fitness' },
  ],
  // Set 3
  [
    { id: 11, name: 'Retro Cam 4K', image: '/images/products/sneakers-white.png', tag: 'Fashion' },
    { id: 12, name: 'Novel Books', image: '/images/products/book.png', tag: 'Books' },
    { id: 13, name: 'Urban Commute', image: '/images/products/backpack.jpg', tag: 'Bags' },
    { id: 14, name: 'Timber Boot', image: '/images/products/boots.jpg', tag: 'Boots' },
    { id: 15, name: 'Organic Basket', image: '/images/products/fruits.jpg', tag: 'Groceries' },
  ],
];

export const vendorCards: VendorCard[] = [
  { image: '/images/shopam pictures/african-vendor.jpg', name: 'Fashion shops', tag: 'Clothes, fabrics and tailoring' },
  { image: '/images/shopam pictures/ankara stalls.jpg', name: 'Ankara and fabrics', tag: 'Prints, lace and more' },
  { image: '/images/shopam pictures/food-vendors.jpg', name: 'Food vendors', tag: 'Meals, soups and snacks' },
  { image: '/images/products/hair.jpg', name: 'Beauty and hair', tag: 'Hair, skin and makeup' },
  { image: '/images/products/sneakers-orange.jpg', name: 'Shoes and sneakers', tag: 'Footwear for everyone' },
];

export const customerCollage = [
  '/images/shopam pictures/black-friends.jpg',
  '/images/shopam pictures/black-family.jpg',
  '/images/shopam pictures/blackcustomers.jpg',
  '/images/products/backpack.jpg',
];
