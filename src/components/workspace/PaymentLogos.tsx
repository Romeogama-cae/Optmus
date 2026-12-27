import type { MockCardBrand, MockMobileOperator } from '../../api/profile';

export const MOBILE_OPERATORS: readonly MockMobileOperator[] = [
  'M-Pesa',
  'Airtel Money',
  'Orange Money',
  'Afrimoney',
];

export const CARD_BRANDS: readonly MockCardBrand[] = [
  'Visa',
  'Mastercard',
  'American Express',
  'UnionPay',
];

const MOBILE_OPERATOR_LOGOS: Record<MockMobileOperator, string> = {
  'M-Pesa':
    '/assets/aistudio/Votreanisa-95FF3E9BC13F530938C9207CF610112D9A9B6324_85b4a918.png',
  'Airtel Money':
    '/assets/aistudio/Airtel-Money-API-Integration-Guide-ClickPesa-EF1B72B54BD2A116AB8EA7DC035C5A7E5E99F897_90a86db9.png',
  'Orange Money':
    '/assets/aistudio/Accueil-Orange-Money-Orange-Money-Cameroun-34433A6801513AE6BA37B6CD4B6E2CF8880499D1_4dacd65d.png',
  Afrimoney:
    '/assets/aistudio/Sierra-Leone-Commercial-Bank--1916288843_1a04c4c2.jpg',
};

interface LogoSizeProps {
  compact?: boolean;
}

export function CardBrandLogo({
  brand,
  compact = false,
}: { brand: MockCardBrand } & LogoSizeProps) {
  const box = compact ? 'h-6 w-10 px-1 rounded' : 'h-8 w-14 px-2 rounded-md';

  if (brand === 'Visa') {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center bg-[#1A1F71] font-sans font-extrabold italic tracking-tight text-white shadow-xs ring-1 ring-black/10 ${box} ${
          compact ? 'text-[9px]' : 'text-[11px]'
        }`}
      >
        <span className="relative leading-none">
          <span className="absolute -top-0.5 -left-1 h-1 w-1 rounded-[1px] bg-[#F7B600]" />
          VISA
        </span>
      </span>
    );
  }

  if (brand === 'Mastercard') {
    const circle = compact ? 'h-3 w-3' : 'h-4 w-4';
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center bg-white shadow-xs ring-1 ring-[#DCE4F0] ${box}`}
      >
        <span className="relative inline-flex items-center">
          <span className={`rounded-full bg-[#EB001B] ${circle}`} />
          <span
            className={`-ml-1.5 rounded-full bg-[#F79E1B]/95 mix-blend-multiply ${circle}`}
          />
        </span>
      </span>
    );
  }

  if (brand === 'American Express') {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 flex-col items-center justify-center bg-[#006FCF] font-sans font-black leading-none tracking-tight text-white shadow-xs ring-1 ring-black/10 ${box} ${
          compact ? 'text-[7px]' : 'text-[9px]'
        }`}
      >
        <span>AM</span>
        <span className="-mt-[1px]">EX</span>
      </span>
    );
  }

  // UnionPay
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-[#00447C] font-sans font-bold italic leading-none text-white shadow-xs ring-1 ring-black/10 ${box} ${
        compact ? 'text-[7px]' : 'text-[8.5px]'
      }`}
    >
      <span className="absolute inset-y-0 left-0 w-2/5 -skew-x-12 -translate-x-0.5 bg-[#E21836]" />
      <span className="absolute inset-y-0 right-0 w-1/3 -skew-x-12 translate-x-0.5 bg-[#007B84]" />
      <span className="relative z-10 tracking-tight">UnionPay</span>
    </span>
  );
}

export function MobileOperatorLogo({
  operator,
  compact = false,
}: { operator: MockMobileOperator } & LogoSizeProps) {
  const box = compact ? 'h-6 w-10 p-0.5 rounded' : 'h-12 w-20 p-1.5 rounded-lg';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-xs ring-1 ring-[#DCE4F0] ${box}`}
    >
      <img
        src={MOBILE_OPERATOR_LOGOS[operator]}
        alt={operator}
        className="h-full w-full object-contain"
        loading="lazy"
      />
    </span>
  );
}
