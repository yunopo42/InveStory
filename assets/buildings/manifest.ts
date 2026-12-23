import type { BuildingLevel, BuildingType } from '@/shared/types';

/**
 * Hangi binanın hangi seviyede hangi görseli kullandığı.
 * Yeni görseli binanın klasörüne `bank_lv2.png` biçiminde ekle ve ilgili satırı değiştir.
 * Metro yalnızca sabit yazılmış `require` yollarını bulur; yolu değişkenle kurma.
 */
export const buildingImages: Record<BuildingType, Record<BuildingLevel, number>> = {
  bank: {
    1: require('./bank/bank_lv1.png'),
    2: require('./bank/bank_lv2.png'),
    3: require('./bank/bank_lv3.png'),
    4: require('./bank/bank_lv4.png'),
    5: require('./bank/bank_lv5.png'),
  },
  investment: {
    1: require('./investment/investment_lv1.png'),
    2: require('./investment/investment_lv1.png'),
    3: require('./investment/investment_lv1.png'),
    4: require('./investment/investment_lv1.png'),
    5: require('./investment/investment_lv1.png'),
  },
  market: {
    1: require('./market/market_lv1.png'),
    2: require('./market/market_lv1.png'),
    3: require('./market/market_lv1.png'),
    4: require('./market/market_lv1.png'),
    5: require('./market/market_lv1.png'),
  },
  restaurant: {
    1: require('./restaurant/restaurant_lv1.png'),
    2: require('./restaurant/restaurant_lv1.png'),
    3: require('./restaurant/restaurant_lv1.png'),
    4: require('./restaurant/restaurant_lv1.png'),
    5: require('./restaurant/restaurant_lv1.png'),
  },
  transport: {
    1: require('./transport/transport_lv1.png'),
    2: require('./transport/transport_lv1.png'),
    3: require('./transport/transport_lv1.png'),
    4: require('./transport/transport_lv1.png'),
    5: require('./transport/transport_lv1.png'),
  },
};
