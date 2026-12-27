import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Landmark,
  Lock,
  LogOut,
  MessageCircle,
  Pencil,
  Plus,
  Smartphone,
  Store,
  Trash2,
  User,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import type { WorkspaceBootstrap } from '../../types/optimus';
import {
  addMockEmployee,
  getMockEmployees,
  getMockShopInfo,
  getMockSubscriptionRequests,
  getMockUserProfile,
  saveMockSubscriptionRequest,
  simulatePasswordChange,
  toggleMockEmployeeStatus,
  updateMockShopInfo,
  updateMockUserProfile,
  type MockCardBrand,
  type MockEmployee,
  type MockMobileOperator,
  type MockProfileUser,
  type MockShopInfo,
  type MockSubscriptionRequest,
} from '../../api/profile';
import {
  CARD_BRANDS,
  CardBrandLogo,
  MOBILE_OPERATORS,
  MobileOperatorLogo,
} from './PaymentLogos';
import { PROFILE_LANG_OPTIONS, useProfileI18n } from '../../i18n/profile';
import { useI18n } from '../../lib/i18n';
import { formatDateOnly } from '../../lib/format';
import { PWAInstallButton } from '../PWAInstallButton';
import type { WorkspaceTab } from './DashboardTab';

interface ProfileTabProps {
  data: WorkspaceBootstrap;
  initialSection?: ProfileSection;
  onNavigate: (tab: WorkspaceTab) => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export type ProfileSection =
  | 'main'
  | 'info'
  | 'shop'
  | 'team'
  | 'subscription'
  | 'language'
  | 'security'
  | 'help';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const WHATSAPP_NUMBER = '243961854343';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OP';
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('read_error'));
    reader.readAsDataURL(file);
  });
}

function computeDaysRemaining(echeance: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(echeance.length === 10 ? `${echeance}T00:00:00` : echeance);
  if (Number.isNaN(target.getTime())) return 0;
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function computeNewDueDate(
  currentDue: string,
  cycle: '14d' | '1m' | '3m' | '6m' | '12m'
): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const parsed = new Date(currentDue.length === 10 ? `${currentDue}T00:00:00` : currentDue);
  const base = !Number.isNaN(parsed.getTime()) && parsed > today ? parsed : today;
  const next = new Date(base);
  if (cycle === '14d') {
    next.setDate(next.getDate() + 14);
  } else {
    const months = cycle === '1m' ? 1 : cycle === '3m' ? 3 : cycle === '6m' ? 6 : 12;
    next.setMonth(next.getMonth() + months);
  }
  const yyyy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, '0');
  const dd = String(next.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function ProfileTab({
  data,
  initialSection = 'main',
  onNavigate,
  onLogout,
  onNotify,
}: ProfileTabProps) {
  const { lang, setProfileLang, tp } = useProfileI18n();
  const { t } = useI18n();
  const isPatron = data.currentUser.role === 'patron';
  const isExpired = data.licence.etat === 'expiree' || data.licence.etat === 'annulee';

  const [activeSection, setActiveSection] = useState<ProfileSection>(initialSection);
  const [billingCycle, setBillingCycle] = useState<'1m' | '3m' | '6m' | '12m'>('12m');
  const [subscriptionStep, setSubscriptionStep] = useState<'plans' | 'checkout' | 'confirmation'>(
    'plans'
  );
  const [selectedPlan, setSelectedPlan] = useState<'trial' | 'pro' | 'proMax'>('pro');
  const [paymentMethod, setPaymentMethod] = useState<'mobile_money' | 'card' | 'bank_transfer'>(
    'mobile_money'
  );
  const [mobileOperator, setMobileOperator] = useState<MockMobileOperator>('M-Pesa');
  const [cardBrand, setCardBrand] = useState<MockCardBrand>('Visa');
  const [cardHolder, setCardHolder] = useState('');
  const [bankCardNumber, setBankCardNumber] = useState('');
  const [bankCardExpiry, setBankCardExpiry] = useState('');
  const [bankCardCvv, setBankCardCvv] = useState('');
  const [payPhone, setPayPhone] = useState('');
  const [txRef, setTxRef] = useState('');
  const [submittingSub, setSubmittingSub] = useState(false);
  const [subError, setSubError] = useState('');
  const [latestRequest, setLatestRequest] = useState<MockSubscriptionRequest | null>(() => {
    const list = getMockSubscriptionRequests(data.organisation.idOrg);
    return list[0] ?? null;
  });
  const [confirmedRequest, setConfirmedRequest] = useState<MockSubscriptionRequest | null>(null);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const userFallback = useMemo(
    () => ({ nom: data.currentUser.nom, telephone: data.currentUser.telephone || '' }),
    [data.currentUser.nom, data.currentUser.telephone]
  );

  const [profile, setProfile] = useState<MockProfileUser>(() =>
    getMockUserProfile(data.currentUser.idUser, userFallback)
  );
  const [shop, setShop] = useState<MockShopInfo>(() =>
    getMockShopInfo(data.organisation.idOrg, data.organisation.nom)
  );
  const [employees, setEmployees] = useState<MockEmployee[]>(() =>
    getMockEmployees(data.organisation.idOrg, data.utilisateurs)
  );

  useEffect(() => {
    setProfile(getMockUserProfile(data.currentUser.idUser, userFallback));
    setShop(getMockShopInfo(data.organisation.idOrg, data.organisation.nom));
    setEmployees(getMockEmployees(data.organisation.idOrg, data.utilisateurs));
    const list = getMockSubscriptionRequests(data.organisation.idOrg);
    setLatestRequest(list[0] ?? null);
  }, [data.currentUser.idUser, data.organisation.idOrg, data.organisation.nom, data.utilisateurs, userFallback]);

  // Reset inline states when changing section
  useEffect(() => {
    setEditingInfo(false);
    setEditingShop(false);
    setAddingEmp(false);
    setConfirmToggleEmp(null);
    setPasswordFeedback(null);
    setSubscriptionStep('plans');
    setSubError('');
  }, [activeSection]);

  // Ensure Employé can never land on a Patron-only section
  const currentSection: ProfileSection =
    !isPatron &&
    (activeSection === 'shop' || activeSection === 'team' || activeSection === 'subscription')
      ? 'main'
      : activeSection;

  // 1. Personal info edit state (Patron only)
  const [editingInfo, setEditingInfo] = useState(false);
  const [infoNom, setInfoNom] = useState(profile.nom);
  const [infoTel, setInfoTel] = useState(profile.telephone);

  // 2. Shop edit state (Patron only, disabled if expired)
  const [editingShop, setEditingShop] = useState(false);
  const [shopNom, setShopNom] = useState(shop.nom);
  const [shopAdresse, setShopAdresse] = useState(shop.adresse);

  // 3. Team state (Patron only, disabled if expired)
  const [addingEmp, setAddingEmp] = useState(false);
  const [empNom, setEmpNom] = useState('');
  const [empTel, setEmpTel] = useState('');
  const [confirmToggleEmp, setConfirmToggleEmp] = useState<MockEmployee | null>(null);

  // 6. Security (simulated password change — never stores passwords)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // 8. Logout confirmation
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  const initials = getInitials(profile.nom);
  const roleLabel = isPatron ? tp('roles.patron') : tp('roles.employe');
  const daysRemaining = computeDaysRemaining(data.licence.echeance);

  const planLabel =
    data.licence.etat === 'essai'
      ? tp('subscription.planTrial')
      : data.licence.optionMax
        ? tp('subscription.planProMax')
        : tp('subscription.planPro');

  const statusLabel =
    data.licence.etat === 'active'
      ? tp('subscription.statusActive')
      : data.licence.etat === 'essai'
        ? tp('subscription.statusTrial')
        : data.licence.etat === 'annulee'
          ? tp('subscription.statusCancelled')
          : tp('subscription.statusExpired');

  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    tp('help.whatsappMessage')
  )}`;

  const planPrices = {
    '1m': {
      label: t.pricing.durations['1m'],
      pro: '5,49 $',
      proMax: '8,99 $',
      proSub: t.pricing.sub1m,
      proMaxSub: t.pricing.sub1m,
    },
    '3m': {
      label: t.pricing.durations['3m'],
      pro: '13,49 $',
      proMax: '23,49 $',
      proSub: t.pricing.sub3mPro,
      proMaxSub: t.pricing.sub3mProMax,
    },
    '6m': {
      label: t.pricing.durations['6m'],
      pro: '24,49 $',
      proMax: '41,49 $',
      proSub: t.pricing.sub6mPro,
      proMaxSub: t.pricing.sub6mProMax,
    },
    '12m': {
      label: t.pricing.durations['12m'],
      pro: '41,99 $',
      proMax: '71,99 $',
      proSub: t.pricing.sub12mPro,
      proMaxSub: t.pricing.sub12mProMax,
    },
  } as const;
  const activePrice = planPrices[billingCycle];

  const selectedPlanLabel =
    selectedPlan === 'trial'
      ? t.pricing.trialTitle
      : selectedPlan === 'proMax'
        ? t.pricing.proMaxTitle
        : t.pricing.proTitle;
  const selectedCycle: '14d' | '1m' | '3m' | '6m' | '12m' =
    selectedPlan === 'trial' ? '14d' : billingCycle;
  const selectedDurationLabel =
    selectedPlan === 'trial' ? tp('subscription.checkout.duration14d') : activePrice.label;
  const selectedAmountLabel =
    selectedPlan === 'trial'
      ? '0 $'
      : selectedPlan === 'proMax'
        ? activePrice.proMax
        : activePrice.pro;
  const estimatedNewDue = computeNewDueDate(data.licence.echeance, selectedCycle);

  function openCheckoutForPlan(plan: 'trial' | 'pro' | 'proMax') {
    setSelectedPlan(plan);
    setPayPhone(profile.telephone || '');
    setCardHolder(profile.nom || '');
    setBankCardNumber('');
    setBankCardExpiry('');
    setBankCardCvv('');
    setTxRef('');
    setSubError('');
    setSubscriptionStep('checkout');
  }

  async function handleConfirmSubscription(e: FormEvent) {
    e.preventDefault();
    setSubError('');
    if (selectedPlan !== 'trial' && paymentMethod === 'mobile_money' && !payPhone.trim()) {
      setSubError(tp('subscription.checkout.phoneRequired'));
      return;
    }
    const cleanCardDigits = bankCardNumber.replace(/\D/g, '');
    if (
      selectedPlan !== 'trial' &&
      paymentMethod === 'card' &&
      (cleanCardDigits.length < 12 ||
        bankCardExpiry.trim().length < 5 ||
        bankCardCvv.replace(/\D/g, '').length < 3 ||
        !cardHolder.trim())
    ) {
      setSubError(tp('subscription.checkout.cardFieldsRequired'));
      return;
    }
    setSubmittingSub(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      const cleanLast4 = paymentMethod === 'card' ? cleanCardDigits.slice(-4) : '';
      // Never persist full card number, expiry date, or CVV
      const record = saveMockSubscriptionRequest(data.organisation.idOrg, {
        plan: selectedPlan,
        cycle: selectedCycle,
        amountLabel: selectedAmountLabel,
        paymentMethod: selectedPlan === 'trial' ? 'free' : paymentMethod,
        operator: selectedPlan !== 'trial' && paymentMethod === 'mobile_money' ? mobileOperator : null,
        cardBrand: selectedPlan !== 'trial' && paymentMethod === 'card' ? cardBrand : null,
        cardHolder: selectedPlan !== 'trial' && paymentMethod === 'card' ? cardHolder.trim() : '',
        cardLast4: selectedPlan !== 'trial' && paymentMethod === 'card' ? cleanLast4 : '',
        phone: selectedPlan !== 'trial' && paymentMethod === 'mobile_money' ? payPhone.trim() : '',
        transactionRef: selectedPlan !== 'trial' ? txRef.trim() : '',
        newDueDate: estimatedNewDue,
      });
      setBankCardNumber('');
      setBankCardExpiry('');
      setBankCardCvv('');
      setLatestRequest(record);
      setConfirmedRequest(record);
      setSubscriptionStep('confirmation');
      onNotify('success', tp('subscription.checkout.successToast'));
    } finally {
      setSubmittingSub(false);
    }
  }

  const sectionTitle =
    currentSection === 'info'
      ? tp('info.title')
      : currentSection === 'shop'
        ? tp('shop.title')
        : currentSection === 'team'
          ? tp('team.title')
          : currentSection === 'subscription'
            ? subscriptionStep === 'checkout'
              ? selectedPlan === 'trial'
                ? tp('subscription.checkout.trialTitle')
                : tp('subscription.checkout.title')
              : subscriptionStep === 'confirmation'
                ? tp('subscription.checkout.doneTitle')
                : tp('subscription.title')
            : currentSection === 'language'
              ? tp('language.title')
              : currentSection === 'security'
                ? tp('security.title')
                : currentSection === 'help'
                  ? tp('help.title')
                  : tp('navTitle');

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isPatron) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', tp('header.photoInvalid'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onNotify('error', tp('header.photoTooLarge'));
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file);
      const next = updateMockUserProfile(data.currentUser.idUser, data.currentUser.role, userFallback, {
        photoDataUrl: dataUrl,
      });
      setProfile(next);
      onNotify('success', tp('header.photoUpdated'));
    } catch {
      onNotify('error', tp('header.photoInvalid'));
    }
  }

  function handleSaveInfo(e: FormEvent) {
    e.preventDefault();
    if (!isPatron) return;
    if (!infoNom.trim()) {
      onNotify('error', tp('info.nameRequired'));
      return;
    }
    const next = updateMockUserProfile(data.currentUser.idUser, data.currentUser.role, userFallback, {
      nom: infoNom.trim(),
      telephone: infoTel.trim(),
    });
    setProfile(next);
    setEditingInfo(false);
    onNotify('success', tp('info.saved'));
  }

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isPatron || isExpired) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', tp('header.photoInvalid'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onNotify('error', tp('header.photoTooLarge'));
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file);
      const next = updateMockShopInfo(data.organisation.idOrg, data.organisation.nom, {
        logoDataUrl: dataUrl,
      });
      setShop(next);
      onNotify('success', tp('shop.saved'));
    } catch {
      onNotify('error', tp('header.photoInvalid'));
    }
  }

  function handleRemoveLogo() {
    if (!isPatron || isExpired) return;
    const next = updateMockShopInfo(data.organisation.idOrg, data.organisation.nom, {
      logoDataUrl: null,
    });
    setShop(next);
    onNotify('success', tp('shop.saved'));
  }

  function handleSaveShop(e: FormEvent) {
    e.preventDefault();
    if (!isPatron || isExpired) return;
    if (!shopNom.trim()) {
      onNotify('error', tp('shop.nameRequired'));
      return;
    }
    const next = updateMockShopInfo(data.organisation.idOrg, data.organisation.nom, {
      nom: shopNom.trim(),
      adresse: shopAdresse.trim(),
    });
    setShop(next);
    setEditingShop(false);
    onNotify('success', tp('shop.saved'));
  }

  function handleAddEmployee(e: FormEvent) {
    e.preventDefault();
    if (!isPatron || isExpired) return;
    if (!empNom.trim()) {
      onNotify('error', tp('team.nameRequired'));
      return;
    }
    const next = addMockEmployee(data.organisation.idOrg, data.utilisateurs, {
      nom: empNom.trim(),
      telephone: empTel.trim(),
    });
    setEmployees(next);
    setEmpNom('');
    setEmpTel('');
    setAddingEmp(false);
    onNotify('success', tp('team.added'));
  }

  function handleConfirmToggleEmployee() {
    if (!confirmToggleEmp || !isPatron || isExpired) return;
    const wasActive = confirmToggleEmp.actif;
    const next = toggleMockEmployeeStatus(
      data.organisation.idOrg,
      data.utilisateurs,
      confirmToggleEmp.idUser
    );
    setEmployees(next);
    setConfirmToggleEmp(null);
    onNotify('success', wasActive ? tp('team.deactivated') : tp('team.reactivated'));
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setPasswordFeedback(null);
    setSavingPassword(true);
    try {
      const result = await simulatePasswordChange({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!result.ok) {
        setPasswordFeedback({ type: 'error', text: tp(`security.${result.errorKey}`) });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      const msg = tp('security.success');
      setPasswordFeedback({ type: 'success', text: msg });
      onNotify('success', msg);
    } finally {
      setSavingPassword(false);
    }
  }

  const cardClass =
    'rounded-2xl border border-[#DCE4F0] bg-white p-5 shadow-xs dark:border-[#22326B] dark:bg-[#0D163D] sm:p-6';
  const inputClass =
    'w-full rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] px-3.5 py-2.5 text-sm text-[#070B2E] placeholder:text-[#52607A] focus:border-[#0040CC] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#38BDF8]';

  const menuItems: Array<{
    id: Exclude<ProfileSection, 'main'>;
    icon: typeof User;
    iconWrapClass: string;
    title: string;
    summary: string;
    patronOnly?: boolean;
  }> = [
    {
      id: 'info',
      icon: User,
      iconWrapClass: 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]',
      title: tp('info.title'),
      summary: profile.telephone || profile.nom,
    },
    {
      id: 'shop',
      icon: Store,
      iconWrapClass: 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]',
      title: tp('shop.title'),
      summary: isExpired ? tp('shop.disabledNotice') : shop.nom,
      patronOnly: true,
    },
    {
      id: 'team',
      icon: Users,
      iconWrapClass: 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]',
      title: tp('team.title'),
      summary: isExpired ? tp('team.disabledNotice') : String(employees.length),
      patronOnly: true,
    },
    {
      id: 'subscription',
      icon: CreditCard,
      iconWrapClass: 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]',
      title: tp('subscription.title'),
      summary: `${planLabel} · ${statusLabel}`,
      patronOnly: true,
    },
    {
      id: 'language',
      icon: Globe,
      iconWrapClass: 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]',
      title: tp('language.title'),
      summary: tp(`language.names.${lang}`),
    },
    {
      id: 'security',
      icon: Lock,
      iconWrapClass: 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]',
      title: tp('security.title'),
      summary: tp('security.submit'),
    },
    {
      id: 'help',
      icon: HelpCircle,
      iconWrapClass: 'bg-[#F0FDF4] text-[#15803D] dark:bg-[#052E16]/70 dark:text-[#4ADE80]',
      title: tp('help.title'),
      summary: tp('help.whatsappButton'),
    },
  ];

  const visibleMenuItems = menuItems.filter(
    (item) => item.id !== 'help' && (!item.patronOnly || isPatron)
  );

  return (
    <div
      className={`mx-auto w-full ${
        currentSection === 'subscription' && subscriptionStep === 'plans'
          ? 'max-w-5xl'
          : 'max-w-3xl'
      } space-y-4 sm:space-y-5`}
    >
      {/* Top title & back button */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (currentSection === 'subscription' && subscriptionStep !== 'plans') {
              setSubscriptionStep('plans');
            } else if (currentSection === 'main') {
              onNavigate('dashboard');
            } else {
              setActiveSection('main');
            }
          }}
          aria-label={tp('back')}
          title={tp('back')}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DCE4F0] bg-white text-[#070B2E] transition-colors hover:border-[#0040CC] hover:bg-[#EFF6FF] hover:text-[#0040CC] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#F1F5F9] dark:hover:border-[#38BDF8] dark:hover:bg-[#132052] dark:hover:text-[#38BDF8] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#070B2E] dark:text-[#F1F5F9] sm:text-3xl">
          {sectionTitle}
        </h1>
      </div>

      {/* Expired subscription notice */}
      {isExpired && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#92400E] dark:border-[#78350F] dark:bg-[#451A03]/70 dark:text-[#FDE68A]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="font-semibold">{tp('expiredBanner.title')}</div>
            <p className="mt-0.5 leading-relaxed">{tp('expiredBanner.description')}</p>
          </div>
        </div>
      )}

      {/* MAIN PROFILE SCREEN (Header card unchanged + navigation cards + logout) */}
      {currentSection === 'main' && (
        <>
          {/* Header Card (ALL users — unchanged) */}
          <section className={cardClass}>
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              <div className="relative shrink-0">
                {profile.photoDataUrl ? (
                  <img
                    src={profile.photoDataUrl}
                    alt={profile.nom}
                    className="h-20 w-20 rounded-full object-cover ring-4 ring-[#EFF6FF] dark:ring-[#132052]"
                  />
                ) : (
                  <div
                    className={`flex h-20 w-20 items-center justify-center rounded-full text-2xl font-bold text-white ring-4 ring-[#EFF6FF] dark:ring-[#132052] ${
                      isPatron ? 'bg-[#FF8800]' : 'bg-[#0040CC]'
                    }`}
                  >
                    {initials}
                  </div>
                )}

                {isPatron && (
                  <>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handlePhotoUpload(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      aria-label={tp('header.changePhoto')}
                      title={tp('header.changePhoto')}
                      className="absolute bottom-0 right-0 inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#0040CC] text-white shadow-md transition-colors hover:bg-[#000073] dark:border-[#0D163D] cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-xl font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                  {profile.nom}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]">
                    {data.licence.etat === 'active' && (
                      <span
                        className="inline-block h-2 w-2 rounded-full bg-[#22C55E]"
                        aria-hidden="true"
                      />
                    )}
                    {roleLabel}
                  </span>
                  <span className="truncate text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                    {shop.nom}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Section navigation list */}
          <div className="overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white shadow-xs divide-y divide-[#DCE4F0] dark:border-[#22326B] dark:bg-[#0D163D] dark:divide-[#22326B]">
            {visibleMenuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F4F7FC] dark:hover:bg-[#132052]/60 cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.iconWrapClass}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-display text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                        {item.title}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-[#52607A] dark:text-[#94A3B8]">
                        {item.summary}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                </button>
              );
            })}
          </div>

          {/* Installable app (PWA) card */}
          <PWAInstallButton variant="card" />

          {/* 7 & 8. Aide & Se déconnecter on the same line */}
          {confirmingLogout ? (
            <section className={cardClass}>
              <div role="alertdialog" className="space-y-3 text-center sm:text-left">
                <div className="text-sm font-bold text-[#DC2626] dark:text-[#FCA5A5]">
                  {tp('logout.confirmTitle')}
                </div>
                <p className="text-xs text-[#52607A] dark:text-[#94A3B8]">
                  {tp('logout.confirmBody')}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setConfirmingLogout(false)}
                    className="rounded-xl border border-[#DCE4F0] px-4 py-2.5 text-xs font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
                  >
                    {tp('logout.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    {tp('logout.confirm')}
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveSection('help')}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCE4F0] bg-white px-4 py-3 text-sm font-semibold text-[#15803D] shadow-xs transition-colors hover:border-[#16A34A] hover:bg-[#F0FDF4] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#4ADE80] dark:hover:border-[#4ADE80] dark:hover:bg-[#052E16]/40 cursor-pointer"
              >
                <HelpCircle className="h-4 w-4 shrink-0" />
                <span className="truncate">{tp('help.title')}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmingLogout(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#B91C1C] cursor-pointer"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="truncate">{tp('logout.button')}</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* 1. DEDICATED INTERFACE: Mes informations */}
      {currentSection === 'info' && (
        <section className={cardClass}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]">
                <User className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {tp('info.title')}
                </h2>
                <p className="text-xs text-[#52607A] dark:text-[#94A3B8]">
                  {isPatron ? tp('info.roleLockedHint') : tp('info.readOnlyHint')}
                </p>
              </div>
            </div>

            {isPatron && !editingInfo && (
              <button
                type="button"
                onClick={() => {
                  setInfoNom(profile.nom);
                  setInfoTel(profile.telephone);
                  setEditingInfo(true);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-1.5 text-xs font-semibold text-[#070B2E] transition-colors hover:border-[#0040CC] hover:text-[#0040CC] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                {tp('info.edit')}
              </button>
            )}
          </div>

          {isPatron && editingInfo ? (
            <form onSubmit={handleSaveInfo} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('info.name')}
                </label>
                <input
                  type="text"
                  required
                  value={infoNom}
                  onChange={(e) => setInfoNom(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('info.phone')}
                </label>
                <input
                  type="tel"
                  value={infoTel}
                  onChange={(e) => setInfoTel(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <span className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('info.role')}
                </span>
                <div className="rounded-xl border border-[#DCE4F0] bg-[#F4F7FC]/60 px-3.5 py-2.5 text-sm font-medium text-[#52607A] dark:border-[#22326B] dark:bg-[#132052]/50 dark:text-[#94A3B8]">
                  {roleLabel}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingInfo(false)}
                  className="rounded-xl border border-[#DCE4F0] px-4 py-2 text-xs font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
                >
                  {tp('info.cancel')}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0040CC] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#000073] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  {tp('info.save')}
                </button>
              </div>
            </form>
          ) : (
            <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('info.name')}
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {profile.nom}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('info.phone')}
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {profile.telephone || tp('info.noPhone')}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60 sm:col-span-2">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('info.role')}
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {roleLabel}
                </dd>
              </div>
            </dl>
          )}
        </section>
      )}

      {/* 2. DEDICATED INTERFACE: Ma boutique (PATRON ONLY) */}
      {isPatron && currentSection === 'shop' && (
        <section className={cardClass}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]">
                <Store className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {tp('shop.title')}
                </h2>
                <p className="text-xs text-[#52607A] dark:text-[#94A3B8]">
                  {isExpired ? tp('shop.disabledNotice') : tp('shop.subtitle')}
                </p>
              </div>
            </div>

            {!editingShop && (
              <button
                type="button"
                disabled={isExpired}
                onClick={() => {
                  setShopNom(shop.nom);
                  setShopAdresse(shop.adresse);
                  setEditingShop(true);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] px-3 py-1.5 text-xs font-semibold text-[#070B2E] transition-colors hover:border-[#0040CC] hover:text-[#0040CC] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                {tp('shop.edit')}
              </button>
            )}
          </div>

          {/* Receipt logo row */}
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
            {shop.logoDataUrl ? (
              <img
                src={shop.logoDataUrl}
                alt={shop.nom}
                className="h-14 w-14 rounded-xl border border-[#DCE4F0] bg-white object-contain p-1 dark:border-[#22326B]"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white text-[#94A3B8] dark:border-[#334155] dark:bg-[#0D163D]">
                <Store className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                {tp('shop.logo')}
              </div>
              <div className="mt-0.5 text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                {shop.logoDataUrl ? shop.nom : tp('shop.noLogo')}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                disabled={isExpired}
                onChange={(e) => void handleLogoUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={isExpired}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#070B2E] transition-colors hover:border-[#0040CC] hover:text-[#0040CC] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#F1F5F9] dark:hover:border-[#38BDF8] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                {shop.logoDataUrl ? tp('shop.changeLogo') : tp('shop.uploadLogo')}
              </button>
              {shop.logoDataUrl && (
                <button
                  type="button"
                  disabled={isExpired}
                  onClick={handleRemoveLogo}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#7F1D1D] dark:bg-[#450A0A]/70 dark:text-[#FCA5A5] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {tp('shop.removeLogo')}
                </button>
              )}
            </div>
          </div>

          {editingShop ? (
            <form onSubmit={handleSaveShop} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('shop.name')}
                </label>
                <input
                  type="text"
                  required
                  disabled={isExpired}
                  value={shopNom}
                  onChange={(e) => setShopNom(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('shop.address')}
                </label>
                <input
                  type="text"
                  disabled={isExpired}
                  value={shopAdresse}
                  onChange={(e) => setShopAdresse(e.target.value)}
                  placeholder={tp('shop.addressPlaceholder')}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingShop(false)}
                  className="rounded-xl border border-[#DCE4F0] px-4 py-2 text-xs font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
                >
                  {tp('shop.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isExpired}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0040CC] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#000073] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  {tp('shop.save')}
                </button>
              </div>
            </form>
          ) : (
            <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('shop.name')}
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {shop.nom}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('shop.address')}
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {shop.adresse || tp('shop.noAddress')}
                </dd>
              </div>
            </dl>
          )}
        </section>
      )}

      {/* 3. DEDICATED INTERFACE: Mon équipe (PATRON ONLY) */}
      {isPatron && currentSection === 'team' && (
        <section className={cardClass}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {tp('team.title')}
                </h2>
                <p className="text-xs text-[#52607A] dark:text-[#94A3B8]">
                  {isExpired ? tp('team.disabledNotice') : tp('team.subtitle')}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isExpired}
              onClick={() => setAddingEmp((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0040CC] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#000073] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] cursor-pointer"
            >
              {addingEmp ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {addingEmp ? tp('team.cancel') : tp('team.add')}
            </button>
          </div>

          {addingEmp && !isExpired && (
            <form
              onSubmit={handleAddEmployee}
              className="mt-4 space-y-3 rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] p-4 dark:border-[#22326B] dark:bg-[#132052]/60"
            >
              <div className="text-xs font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                {tp('team.addTitle')}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                    {tp('team.nameLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    value={empNom}
                    onChange={(e) => setEmpNom(e.target.value)}
                    placeholder={tp('team.namePlaceholder')}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                    {tp('team.phoneLabel')}
                  </label>
                  <input
                    type="tel"
                    value={empTel}
                    onChange={(e) => setEmpTel(e.target.value)}
                    placeholder={tp('team.phonePlaceholder')}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                  {tp('team.roleFixed')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingEmp(false)}
                    className="rounded-lg border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#94A3B8] cursor-pointer"
                  >
                    {tp('team.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {tp('team.confirmAdd')}
                  </button>
                </div>
              </div>
            </form>
          )}

          {confirmToggleEmp && !isExpired && (
            <div
              role="alertdialog"
              className="mt-4 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 dark:border-[#78350F] dark:bg-[#451A03]/70"
            >
              <div className="text-sm font-semibold text-[#92400E] dark:text-[#FDE68A]">
                {confirmToggleEmp.actif
                  ? tp('team.confirmDeactivateTitle')
                  : tp('team.confirmReactivateTitle')}
              </div>
              <p className="mt-1 text-xs text-[#92400E]/90 dark:text-[#FDE68A]/90">
                {confirmToggleEmp.actif
                  ? tp('team.confirmDeactivateBody', { name: confirmToggleEmp.nom })
                  : tp('team.confirmReactivateBody', { name: confirmToggleEmp.nom })}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmToggleEmp(null)}
                  className="rounded-lg border border-[#FDE68A] bg-white px-3 py-1.5 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] dark:border-[#78350F] dark:bg-[#0D163D] dark:text-[#FDE68A] cursor-pointer"
                >
                  {tp('team.cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmToggleEmployee}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer ${
                    confirmToggleEmp.actif
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                      : 'bg-[#16A34A] hover:bg-[#15803D]'
                  }`}
                >
                  {tp('team.confirmAction')}
                </button>
              </div>
            </div>
          )}

          <div className="mt-4 divide-y divide-[#DCE4F0] dark:divide-[#22326B]">
            {employees.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#52607A] dark:text-[#94A3B8]">
                {tp('team.empty')}
              </p>
            ) : (
              employees.map((emp) => (
                <div
                  key={emp.idUser}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                        emp.actif ? 'bg-[#0040CC]' : 'bg-[#94A3B8]'
                      }`}
                    >
                      {getInitials(emp.nom)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                        {emp.nom}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                        <span>{tp('roles.employe')}</span>
                        <span>·</span>
                        <span>{emp.telephone || tp('info.noPhone')}</span>
                        <span>·</span>
                        <span
                          className={
                            emp.actif
                              ? 'font-semibold text-[#15803D] dark:text-[#4ADE80]'
                              : 'font-medium text-[#DC2626] dark:text-[#FCA5A5]'
                          }
                        >
                          {emp.actif ? tp('team.active') : tp('team.inactive')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isExpired}
                    onClick={() => setConfirmToggleEmp(emp)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
                      emp.actif
                        ? 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] dark:border-[#7F1D1D] dark:bg-[#450A0A]/60 dark:text-[#FCA5A5]'
                        : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] dark:border-[#14532D] dark:bg-[#052E16]/60 dark:text-[#4ADE80]'
                    }`}
                  >
                    {emp.actif ? (
                      <>
                        <UserX className="h-3.5 w-3.5" />
                        {tp('team.deactivate')}
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        {tp('team.reactivate')}
                      </>
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* 4. DEDICATED INTERFACE: Mon abonnement (PATRON ONLY) */}
      {isPatron && currentSection === 'subscription' && subscriptionStep === 'plans' && (
        <div className="space-y-8">
          <section className={cardClass}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]">
                  <CreditCard className="h-4 w-4" />
                </span>
                <div className="flex items-center">
                  <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                    {tp('subscription.title')}
                  </h2>
                </div>
              </div>

              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  data.licence.etat === 'active'
                    ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-[#052E16]/70 dark:text-[#4ADE80]'
                    : data.licence.etat === 'essai'
                      ? 'bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]'
                      : 'bg-[#FEF2F2] text-[#DC2626] dark:bg-[#450A0A]/70 dark:text-[#FCA5A5]'
                }`}
              >
                {statusLabel}
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.plan')}
                </dt>
                <dd className="mt-0.5 text-sm font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                  {planLabel}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.dueDate')}
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {formatDateOnly(data.licence.echeance)}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.daysLeft')}
                </dt>
                <dd
                  className={`mt-0.5 text-sm font-bold ${
                    daysRemaining < 0
                      ? 'text-[#DC2626] dark:text-[#FCA5A5]'
                      : daysRemaining <= 7
                        ? 'text-[#B45309] dark:text-[#FBBF24]'
                        : 'text-[#15803D] dark:text-[#4ADE80]'
                  }`}
                >
                  {daysRemaining > 0
                    ? tp('subscription.daysRemainingValue', { count: daysRemaining })
                    : daysRemaining === 0
                      ? tp('subscription.expiresToday')
                      : tp('subscription.expiredDaysAgo', { count: Math.abs(daysRemaining) })}
                </dd>
              </div>
            </dl>

            {latestRequest && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] px-3.5 py-2.5 text-xs dark:border-[#22326B] dark:bg-[#132052]/70">
                <div className="min-w-0">
                  <span className="font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                    {tp('subscription.checkout.lastRequestLabel')} :
                  </span>{' '}
                  <span className="text-[#52607A] dark:text-[#CBD5E1]">
                    {latestRequest.plan === 'trial'
                      ? t.pricing.trialTitle
                      : latestRequest.plan === 'proMax'
                        ? t.pricing.proMaxTitle
                        : t.pricing.proTitle}{' '}
                    · {latestRequest.amountLabel} ·{' '}
                    <span className="font-mono">{latestRequest.reference}</span>
                  </span>
                </div>
                <span className="inline-flex shrink-0 items-center rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E] dark:bg-[#451A03]/70 dark:text-[#FDE68A]">
                  {tp('subscription.checkout.statusPending')}
                </span>
              </div>
            )}

            <div className="mt-4">
              <button
                type="button"
                onClick={() => openCheckoutForPlan(data.licence.optionMax ? 'proMax' : 'pro')}
                className="w-full rounded-xl bg-[#0040CC] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#000073] dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] sm:w-auto cursor-pointer"
              >
                {tp('subscription.renew')}
              </button>
            </div>
          </section>

          {/* Portal pricing plans (same elements as ShowcaseLanding #tarifs) */}
          <section className="space-y-8 pt-2">
            <div className="text-center">
              <h3 className="font-display text-2xl font-bold tracking-tight text-[#0B122E] dark:text-[#F1F5F9] sm:text-3xl">
                {t.pricing.title}
              </h3>
              <p className="mx-auto mt-2.5 max-w-xl text-sm text-[#52607A] dark:text-[#94A3B8]">
                {t.pricing.subtitle}
              </p>

              {/* Duration switcher — updates prices dynamically */}
              <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-1 rounded-xl border border-[#DCE4F0] bg-[#F4F7FC] p-1 dark:border-[#22326B] dark:bg-[#132052]">
                {(['1m', '3m', '6m', '12m'] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBillingCycle(id)}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      billingCycle === id
                        ? 'bg-[#1D5BFF] text-white'
                        : 'text-[#334155] hover:bg-white hover:text-[#0B122E] dark:text-[#CBD5E1] dark:hover:bg-[#0D163D] dark:hover:text-white'
                    }`}
                  >
                    {t.pricing.durations[id]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid items-stretch gap-6 md:grid-cols-3">
              {/* Essai gratuit (14 jours) — Left card */}
              <div className="flex flex-col rounded-2xl border border-[#E6ECF5] bg-white p-7 shadow-[0_14px_38px_-20px_rgba(4,14,56,0.16)] dark:border-[#22326B] dark:bg-[#0D163D]">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-base font-semibold text-[#0B122E] dark:text-[#F1F5F9]">
                    {t.pricing.trialTitle}
                  </h4>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold tracking-tight text-[#0B122E] tabular-nums dark:text-[#F1F5F9]">
                    0 $
                  </span>
                  <span className="text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                    {t.pricing.per14Days}
                  </span>
                </div>
                <p className="mt-1.5 min-h-[1rem] text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {t.pricing.noCommit}
                </p>

                <button
                  type="button"
                  onClick={() => openCheckoutForPlan('trial')}
                  className="mt-5 w-full rounded-lg bg-[#1D5BFF] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F46D8] cursor-pointer"
                >
                  {t.pricing.trialCta}
                </button>

                <ul className="mt-6 space-y-3 text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
                  {t.pricing.trialBullets.map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#0B122E] dark:text-[#38BDF8]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Pro — Center dark focal card */}
              <div className="flex flex-col rounded-2xl border border-white/10 bg-[#040E38] p-7 text-white shadow-[0_24px_56px_-22px_rgba(4,14,56,0.5)]">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-base font-semibold text-white">
                    {t.pricing.proTitle}
                  </h4>
                  <span className="rounded-md border border-white/25 px-2 py-0.5 text-[10px] font-medium text-white/90">
                    {t.pricing.popular}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold tracking-tight text-white tabular-nums">
                    {activePrice.pro}
                  </span>
                  <span className="text-xs font-medium text-white/75">/ {activePrice.label}</span>
                </div>
                <p className="mt-1.5 min-h-[1rem] text-[11px] font-medium text-[#7DD3FC] tabular-nums">
                  {activePrice.proSub}
                </p>

                <button
                  type="button"
                  onClick={() => openCheckoutForPlan('pro')}
                  className="mt-5 w-full rounded-lg bg-[#1D5BFF] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#3B73FF] cursor-pointer"
                >
                  {t.pricing.proCta}
                </button>

                <ul className="mt-6 space-y-3 text-xs font-medium text-white/90">
                  {t.pricing.proBullets.map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <Check className="h-3.5 w-3.5 shrink-0 text-white" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* ProMax — Right card */}
              <div className="flex flex-col rounded-2xl border border-[#E6ECF5] bg-white p-7 shadow-[0_14px_38px_-20px_rgba(4,14,56,0.16)] dark:border-[#22326B] dark:bg-[#0D163D]">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-base font-semibold text-[#0B122E] dark:text-[#F1F5F9]">
                    {t.pricing.proMaxTitle}
                  </h4>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold tracking-tight text-[#0B122E] tabular-nums dark:text-[#F1F5F9]">
                    {activePrice.proMax}
                  </span>
                  <span className="text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                    / {activePrice.label}
                  </span>
                </div>
                <p className="mt-1.5 min-h-[1rem] text-[11px] font-medium text-[#1D5BFF] tabular-nums dark:text-[#38BDF8]">
                  {activePrice.proMaxSub}
                </p>

                <button
                  type="button"
                  onClick={() => openCheckoutForPlan('proMax')}
                  className="mt-5 w-full rounded-lg bg-[#1D5BFF] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F46D8] cursor-pointer"
                >
                  {t.pricing.proMaxCta}
                </button>

                <ul className="mt-6 space-y-3 text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
                  {t.pricing.proMaxBullets.map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#0B122E] dark:text-[#38BDF8]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="text-center text-xs text-[#52607A] dark:text-[#94A3B8]">
              <strong className="font-semibold text-[#0B122E] dark:text-[#F1F5F9]">
                {t.pricing.prorataLead}
              </strong>{' '}
              {t.pricing.prorataBody}{' '}
              <strong className="font-semibold text-[#0B122E] dark:text-[#F1F5F9]">
                {t.pricing.prorataAmount}
              </strong>{' '}
              {t.pricing.prorataTail}
            </p>
          </section>
        </div>
      )}

      {/* 4B. SUBSCRIPTION CONTINUATION: Order summary & Payment method */}
      {isPatron && currentSection === 'subscription' && subscriptionStep === 'checkout' && (
        <form onSubmit={(e) => void handleConfirmSubscription(e)} className="space-y-4">
          <section className={cardClass}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                {tp('subscription.checkout.summaryTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setSubscriptionStep('plans')}
                className="text-xs font-semibold text-[#0040CC] hover:underline dark:text-[#38BDF8] cursor-pointer"
              >
                {tp('subscription.checkout.changePlan')}
              </button>
            </div>

            {selectedPlan !== 'trial' && (
              <div className="mt-4">
                <span className="mb-1.5 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.checkout.duration')}
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(['1m', '3m', '6m', '12m'] as const).map((id) => {
                    const price = selectedPlan === 'proMax' ? planPrices[id].proMax : planPrices[id].pro;
                    const active = billingCycle === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setBillingCycle(id)}
                        className={`rounded-xl border px-3 py-2.5 text-center transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                            : 'border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] hover:border-[#0040CC] dark:border-[#22326B] dark:bg-[#132052]/50 dark:text-[#F1F5F9]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{t.pricing.durations[id]}</div>
                        <div className="mt-0.5 text-[11px] font-medium tabular-nums opacity-80">
                          {price}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.checkout.selectedPlan')}
                </dt>
                <dd className="mt-0.5 text-sm font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                  {selectedPlanLabel} · {selectedDurationLabel}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.checkout.total')}
                </dt>
                <dd className="mt-0.5 font-display text-lg font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                  {selectedAmountLabel}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.checkout.currentDue')}
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {formatDateOnly(data.licence.echeance)}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.checkout.newDue')}
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                  {formatDateOnly(estimatedNewDue)}
                </dd>
              </div>
            </dl>
          </section>

          {selectedPlan === 'trial' ? (
            <section className={cardClass}>
              <p className="text-xs leading-relaxed text-[#52607A] dark:text-[#94A3B8]">
                {tp('subscription.checkout.trialNote')}
              </p>
            </section>
          ) : (
            <section className={cardClass}>
              <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                {tp('subscription.checkout.paymentTitle')}
              </h2>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('mobile_money')}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    paymentMethod === 'mobile_money'
                      ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                      : 'border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] hover:border-[#0040CC] dark:border-[#22326B] dark:bg-[#132052]/50 dark:text-[#F1F5F9]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold">
                      <Smartphone className="h-4 w-4 shrink-0" />
                      {tp('subscription.checkout.methodMobileMoney')}
                    </span>
                    {paymentMethod === 'mobile_money' && <Check className="h-4 w-4 shrink-0" />}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {MOBILE_OPERATORS.map((op) => (
                      <MobileOperatorLogo key={op} operator={op} compact />
                    ))}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    paymentMethod === 'card'
                      ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                      : 'border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] hover:border-[#0040CC] dark:border-[#22326B] dark:bg-[#132052]/50 dark:text-[#F1F5F9]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold">
                      <CreditCard className="h-4 w-4 shrink-0" />
                      {tp('subscription.checkout.methodCard')}
                    </span>
                    {paymentMethod === 'card' && <Check className="h-4 w-4 shrink-0" />}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CARD_BRANDS.map((brand) => (
                      <CardBrandLogo key={brand} brand={brand} compact />
                    ))}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('bank_transfer')}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    paymentMethod === 'bank_transfer'
                      ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                      : 'border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] hover:border-[#0040CC] dark:border-[#22326B] dark:bg-[#132052]/50 dark:text-[#F1F5F9]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold">
                      <Landmark className="h-4 w-4 shrink-0" />
                      {tp('subscription.checkout.methodBank')}
                    </span>
                    {paymentMethod === 'bank_transfer' && <Check className="h-4 w-4 shrink-0" />}
                  </div>
                  <span className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                    SWIFT / IBAN
                  </span>
                </button>
              </div>

              {paymentMethod === 'mobile_money' ? (
                <div className="mt-4 space-y-3">
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                      {tp('subscription.checkout.operator')}
                    </span>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {MOBILE_OPERATORS.map((op) => {
                        const active = mobileOperator === op;
                        return (
                          <button
                            key={op}
                            type="button"
                            onClick={() => setMobileOperator(op)}
                            className={`flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                                : 'border-[#DCE4F0] bg-white text-[#070B2E] hover:border-[#0040CC] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#CBD5E1]'
                            }`}
                          >
                            <div className="flex w-full items-start justify-between gap-2">
                              <MobileOperatorLogo operator={op} />
                              <span
                                className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  active
                                    ? 'border-[#0040CC] bg-[#0040CC] text-white dark:border-[#38BDF8] dark:bg-[#38BDF8] dark:text-[#040E38]'
                                    : 'border-[#CBD5E1] dark:border-[#334155]'
                                }`}
                              >
                                {active && <Check className="h-2.5 w-2.5" />}
                              </span>
                            </div>
                            <span className="text-xs font-semibold leading-tight">{op}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                        {tp('subscription.checkout.phoneLabel')}
                      </label>
                      <input
                        type="tel"
                        required
                        value={payPhone}
                        onChange={(e) => setPayPhone(e.target.value)}
                        placeholder={tp('subscription.checkout.phonePlaceholder')}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                        {tp('subscription.checkout.txRefLabel')}
                      </label>
                      <input
                        type="text"
                        value={txRef}
                        onChange={(e) => setTxRef(e.target.value)}
                        placeholder={tp('subscription.checkout.txRefPlaceholder')}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              ) : paymentMethod === 'card' ? (
                <div className="mt-4 space-y-5">
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                      {tp('subscription.checkout.cardBrandLabel')}
                    </span>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {CARD_BRANDS.map((brand) => {
                        const active = cardBrand === brand;
                        return (
                          <button
                            key={brand}
                            type="button"
                            onClick={() => setCardBrand(brand)}
                            className={`flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                                : 'border-[#DCE4F0] bg-white text-[#070B2E] hover:border-[#0040CC] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#CBD5E1]'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <CardBrandLogo brand={brand} />
                              <span
                                className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  active
                                    ? 'border-[#0040CC] bg-[#0040CC] text-white dark:border-[#38BDF8] dark:bg-[#38BDF8] dark:text-[#040E38]'
                                    : 'border-[#CBD5E1] dark:border-[#334155]'
                                }`}
                              >
                                {active && <Check className="h-2.5 w-2.5" />}
                              </span>
                            </div>
                            <span className="text-xs font-semibold leading-tight">{brand}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#070B2E] dark:text-[#F1F5F9]">
                      {tp('subscription.checkout.cardSectionTitle')}
                    </h3>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                        {tp('subscription.checkout.cardNumberLabel')}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        required
                        maxLength={19}
                        value={bankCardNumber}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                          const grouped = digits.replace(/(.{4})/g, '$1 ').trim();
                          setBankCardNumber(grouped);
                        }}
                        placeholder={tp('subscription.checkout.cardNumberPlaceholder')}
                        className={`${inputClass} font-mono tracking-wider`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                          {tp('subscription.checkout.cardExpiryLabel')}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          required
                          maxLength={5}
                          value={bankCardExpiry}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                            const formatted =
                              digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
                            setBankCardExpiry(formatted);
                          }}
                          placeholder={tp('subscription.checkout.cardExpiryPlaceholder')}
                          className={`${inputClass} font-mono`}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                          {tp('subscription.checkout.cardCvvLabel')}
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          autoComplete="off"
                          required
                          maxLength={4}
                          value={bankCardCvv}
                          onChange={(e) =>
                            setBankCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder={tp('subscription.checkout.cardCvvPlaceholder')}
                          className={`${inputClass} font-mono`}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                        {tp('subscription.checkout.cardHolderLabel')}
                      </label>
                      <input
                        type="text"
                        autoComplete="off"
                        required
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value)}
                        placeholder={tp('subscription.checkout.cardHolderPlaceholder')}
                        className={inputClass}
                      />
                    </div>
                    <p className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                      {tp('subscription.checkout.cardNoStorageNote')}
                    </p>
                  </div>

                  <div className="space-y-3 border-t border-[#DCE4F0] pt-4 dark:border-[#22326B]">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#070B2E] dark:text-[#F1F5F9]">
                      {tp('subscription.checkout.paymentInfoTitle')}
                    </h3>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                        {tp('subscription.checkout.txRefLabel')}
                      </label>
                      <input
                        type="text"
                        value={txRef}
                        onChange={(e) => setTxRef(e.target.value)}
                        placeholder={tp('subscription.checkout.txRefPlaceholder')}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <p className="text-xs leading-relaxed text-[#52607A] dark:text-[#94A3B8]">
                    {tp('subscription.checkout.bankHint')}
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                      {tp('subscription.checkout.txRefLabel')}
                    </label>
                    <input
                      type="text"
                      value={txRef}
                      onChange={(e) => setTxRef(e.target.value)}
                      placeholder={tp('subscription.checkout.txRefPlaceholder')}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <p className="mt-4 text-[11px] text-[#52607A] dark:text-[#94A3B8]">
                {tp('subscription.checkout.simulationNote')}
              </p>
            </section>
          )}

          {subError && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B] dark:bg-[#450A0A]/70 dark:text-[#FCA5A5]"
            >
              {subError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setSubscriptionStep('plans')}
              className="rounded-xl border border-[#DCE4F0] bg-white px-5 py-2.5 text-sm font-semibold text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:bg-[#0D163D] dark:text-[#CBD5E1] cursor-pointer"
            >
              {tp('subscription.checkout.changePlan')}
            </button>
            <button
              type="submit"
              disabled={submittingSub}
              className="rounded-xl bg-[#1D5BFF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F46D8] disabled:opacity-60 cursor-pointer"
            >
              {submittingSub
                ? tp('subscription.checkout.submitting')
                : selectedPlan === 'trial'
                  ? tp('subscription.checkout.confirmTrial')
                  : tp('subscription.checkout.confirm')}
            </button>
          </div>
        </form>
      )}

      {/* 4C. SUBSCRIPTION CONTINUATION: Confirmation receipt */}
      {isPatron &&
        currentSection === 'subscription' &&
        subscriptionStep === 'confirmation' &&
        confirmedRequest && (
          <section className={cardClass}>
            <div className="flex flex-col items-center text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#F0FDF4] text-[#15803D] dark:bg-[#052E16]/70 dark:text-[#4ADE80]">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <h2 className="mt-3 font-display text-lg font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                {tp('subscription.checkout.doneTitle')}
              </h2>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#52607A] dark:text-[#94A3B8]">
                {tp('subscription.checkout.doneSubtitle')}
              </p>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.checkout.reference')}
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-bold text-[#070B2E] dark:text-[#F1F5F9]">
                  {confirmedRequest.reference}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.status')}
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#B45309] dark:text-[#FBBF24]">
                  {tp('subscription.checkout.statusPending')}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.checkout.selectedPlan')}
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {confirmedRequest.plan === 'trial'
                    ? t.pricing.trialTitle
                    : confirmedRequest.plan === 'proMax'
                      ? t.pricing.proMaxTitle
                      : t.pricing.proTitle}{' '}
                  ·{' '}
                  {confirmedRequest.cycle === '14d'
                    ? tp('subscription.checkout.duration14d')
                    : t.pricing.durations[confirmedRequest.cycle]}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.checkout.total')}
                </dt>
                <dd className="mt-0.5 font-display text-base font-bold tabular-nums text-[#0040CC] dark:text-[#38BDF8]">
                  {confirmedRequest.amountLabel}
                </dd>
              </div>
              {confirmedRequest.paymentMethod !== 'free' && (
                <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                  <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                    {tp('subscription.checkout.paymentTitle')}
                  </dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                    {confirmedRequest.paymentMethod === 'mobile_money' ? (
                      <>
                        {confirmedRequest.operator && (
                          <MobileOperatorLogo operator={confirmedRequest.operator} compact />
                        )}
                        <span>
                          {tp('subscription.checkout.methodMobileMoney')}
                          {confirmedRequest.operator ? ` · ${confirmedRequest.operator}` : ''}
                        </span>
                      </>
                    ) : confirmedRequest.paymentMethod === 'card' ? (
                      <>
                        {confirmedRequest.cardBrand && (
                          <CardBrandLogo brand={confirmedRequest.cardBrand} compact />
                        )}
                        <span>
                          {tp('subscription.checkout.methodCard')}
                          {confirmedRequest.cardBrand ? ` · ${confirmedRequest.cardBrand}` : ''}
                          {confirmedRequest.cardLast4 ? ` •••• ${confirmedRequest.cardLast4}` : ''}
                        </span>
                      </>
                    ) : (
                      <span>{tp('subscription.checkout.methodBank')}</span>
                    )}
                  </dd>
                </div>
              )}
              <div className="rounded-xl bg-[#F4F7FC] p-3.5 dark:bg-[#132052]/60">
                <dt className="text-[11px] font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('subscription.checkout.newDue')}
                </dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                  {formatDateOnly(confirmedRequest.newDueDate)}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                  tp('subscription.checkout.whatsappText', {
                    ref: confirmedRequest.reference,
                    plan:
                      confirmedRequest.plan === 'trial'
                        ? t.pricing.trialTitle
                        : confirmedRequest.plan === 'proMax'
                          ? t.pricing.proMaxTitle
                          : t.pricing.proTitle,
                    duration:
                      confirmedRequest.cycle === '14d'
                        ? tp('subscription.checkout.duration14d')
                        : t.pricing.durations[confirmedRequest.cycle],
                    amount: confirmedRequest.amountLabel,
                  })
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#15803D] cursor-pointer"
              >
                <MessageCircle className="h-4 w-4" />
                {tp('subscription.checkout.sendWhatsapp')}
              </a>
              <button
                type="button"
                onClick={() => setSubscriptionStep('plans')}
                className="rounded-xl border border-[#DCE4F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#070B2E] transition-colors hover:border-[#0040CC] hover:text-[#0040CC] dark:border-[#22326B] dark:bg-[#132052] dark:text-[#F1F5F9] cursor-pointer"
              >
                {tp('subscription.checkout.backToPlans')}
              </button>
            </div>
          </section>
        )}

      {/* 5. DEDICATED INTERFACE: Langue */}
      {currentSection === 'language' && (
        <section className={cardClass}>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]">
              <Globe className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                {tp('language.title')}
              </h2>
              <p className="text-xs text-[#52607A] dark:text-[#94A3B8]">
                {tp('language.subtitle')}
              </p>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label={tp('language.selectorLabel')}
            className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          >
            {PROFILE_LANG_OPTIONS.map((opt) => {
              const selected = lang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setProfileLang(opt.code);
                    onNotify('success', tp('language.changed'));
                  }}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#0040CC] bg-[#EFF6FF] text-[#0040CC] dark:border-[#38BDF8] dark:bg-[#132052] dark:text-[#38BDF8]'
                      : 'border-[#DCE4F0] bg-[#F4F7FC] text-[#070B2E] hover:border-[#0040CC] dark:border-[#22326B] dark:bg-[#132052]/50 dark:text-[#F1F5F9] dark:hover:border-[#38BDF8]'
                  }`}
                >
                  <span className="truncate">{tp(`language.names.${opt.code}`)}</span>
                  {selected && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-[#52607A] dark:text-[#94A3B8]">
            {tp('language.fallbackNote')}
          </p>
        </section>
      )}

      {/* 6. DEDICATED INTERFACE: Sécurité */}
      {currentSection === 'security' && (
        <section className={cardClass}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0040CC] dark:bg-[#132052] dark:text-[#38BDF8]">
                <Lock className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {tp('security.title')}
                </h2>
                <p className="text-xs text-[#52607A] dark:text-[#94A3B8]">
                  {tp('security.subtitle')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              aria-label={showPasswords ? tp('security.hide') : tp('security.show')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCE4F0] text-[#52607A] hover:text-[#070B2E] dark:border-[#22326B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
            >
              {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                {tp('security.current')}
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('security.next')}
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52607A] dark:text-[#94A3B8]">
                  {tp('security.confirm')}
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            {passwordFeedback && (
              <div
                role="status"
                className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                  passwordFeedback.type === 'success'
                    ? 'bg-[#F0FDF4] text-[#166534] dark:bg-[#052E16]/70 dark:text-[#86EFAC]'
                    : 'bg-[#FEF2F2] text-[#991B1B] dark:bg-[#450A0A]/70 dark:text-[#FCA5A5]'
                }`}
              >
                {passwordFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full rounded-xl bg-[#000073] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0040CC] disabled:opacity-60 dark:bg-[#1D5BFF] dark:hover:bg-[#3B82FF] sm:w-auto cursor-pointer"
            >
              {savingPassword ? tp('security.submitting') : tp('security.submit')}
            </button>
          </form>
        </section>
      )}

      {/* 7. DEDICATED INTERFACE: Aide */}
      {currentSection === 'help' && (
        <section className={cardClass}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#15803D] dark:bg-[#052E16]/70 dark:text-[#4ADE80]">
                <HelpCircle className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold text-[#070B2E] dark:text-[#F1F5F9]">
                  {tp('help.title')}
                </h2>
                <p className="text-xs text-[#52607A] dark:text-[#94A3B8]">
                  {tp('help.subtitle')}
                </p>
              </div>
            </div>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#15803D] cursor-pointer"
            >
              <MessageCircle className="h-4 w-4" />
              {tp('help.whatsappButton')}
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
