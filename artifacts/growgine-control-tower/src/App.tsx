import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ClerkProvider, SignIn, SignUp, Show, useAuth, useClerk } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import {
  Activity as ActivityIcon, ArrowRight, ArrowUpRight, Boxes, Building2,
  BadgeCheck, Check, CircleHelp, FileClock, Fingerprint, Gauge, Layers3, LockKeyhole, LogOut, Menu, Package, Plus, Search, ShieldCheck,
  Sparkles, Users, X,
} from 'lucide-react';
import {
  getGetControlTowerOverviewQueryKey, getGetControlTowerSessionQueryKey,
  getListControlTowerActivityQueryKey, getListControlTowerCustomersQueryKey,
  getListControlTowerInvitationsQueryKey, getListControlTowerModulesQueryKey,
  getListControlTowerMembersQueryKey, getListControlTowerPartnersQueryKey, getListControlTowerProductsQueryKey,
  getListControlTowerRolesQueryKey, useCreateControlTowerCustomer,
  useCreateControlTowerInvitation, useCreateControlTowerModule,
  useCreateControlTowerPartner, useCreateControlTowerProduct,
  useCreateControlTowerRole, useGetControlTowerOverview, useGetControlTowerSession,
  useListControlTowerActivity, useListControlTowerCustomers,
  useListControlTowerInvitations, useListControlTowerMembers, useListControlTowerModules,
  useListControlTowerPartners, useListControlTowerProducts, useListControlTowerRoles,
  useUpdateControlTowerCustomer, useUpdateControlTowerInvitation,
  useUpdateControlTowerMember, useUpdateControlTowerModule, useUpdateControlTowerPartner,
  useUpdateControlTowerProduct, useUpdateControlTowerRole,
} from '@workspace/api-client-react';
import { Link, Redirect, Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { EntitlementsPage } from './pages/entitlements-page';
import { PlansPage } from './pages/plans-page';
import { SubmodulesPage } from './pages/submodules-page';
import { PartnerGovernance } from './pages/partner-operations';
import { PartnerAccessAssignments, PartnerCustomerDetailPage, PartnerCustomerNewPage, PartnerOperationDetailPage, PartnerPortalPage, ProvisioningPage } from './pages/partner-operations-queue';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPubKey = publishableKeyFromHost(window.location.hostname, import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
function stripBase(path: string) { return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path; }
if (!clerkPubKey) throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: { logoPlacement: 'inside' as const, logoLinkUrl: basePath || '/', logoImageUrl: `${window.location.origin}${basePath}/logo.svg` },
  variables: {
    colorPrimary: '#326c5c', colorForeground: '#26313a', colorMutedForeground: '#737b7e',
    colorDanger: '#b84e43', colorBackground: '#fffdf8', colorInput: '#fffdf8',
    colorInputForeground: '#26313a', colorNeutral: '#26313a', fontFamily: 'DM Sans',
    borderRadius: '0.65rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[#fffdf8] rounded-2xl w-[440px] max-w-full overflow-hidden border border-[#e3dfd4]',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#26313a] font-semibold tracking-tight',
    headerSubtitle: 'text-[#737b7e]',
    socialButtonsBlockButtonText: 'text-[#26313a] font-medium',
    formFieldLabel: 'text-[#34434a] font-medium',
    footerActionLink: 'text-[#326c5c] font-semibold',
    footerActionText: 'text-[#737b7e]',
    dividerText: 'text-[#737b7e]',
    identityPreviewEditButton: 'text-[#326c5c]',
    formFieldSuccessText: 'text-[#326c5c]',
    alertText: 'text-[#8e4038]',
    logoBox: 'mb-2',
    logoImage: 'h-9',
    socialButtonsBlockButton: 'border-[#ded9ce] text-[#26313a]',
    formButtonPrimary: 'bg-[#326c5c] hover:bg-[#28594b] text-white',
    formFieldInput: 'border-[#d8d3c7] text-[#26313a]',
    footerAction: 'text-[#737b7e]',
    dividerLine: 'bg-[#e3dfd4]',
    alert: 'bg-[#f9e9e5] border-[#e8c5bd]',
    otpCodeFieldInput: 'border-[#d8d3c7] text-[#26313a]',
    formFieldRow: 'text-[#34434a]',
    main: 'text-[#26313a]',
  },
};

type NavItem = { title: string; href: string; icon: typeof Gauge; group: string; permission: string };
const navItems: NavItem[] = [
  { title: 'Overview', href: '/dashboard', icon: Gauge, group: 'Control', permission: 'registry:read' },
  { title: 'Products', href: '/products', icon: Package, group: 'Registry', permission: 'registry:read' },
  { title: 'Modules', href: '/modules', icon: Layers3, group: 'Registry', permission: 'registry:read' },
  { title: 'Submodules', href: '/submodules', icon: Layers3, group: 'Registry', permission: 'registry:read' },
  { title: 'Partners', href: '/partners', icon: Building2, group: 'Ecosystem', permission: 'partners:manage' },
  { title: 'Customers', href: '/customers', icon: Users, group: 'Ecosystem', permission: 'customers:manage' },
  { title: 'Partner portal', href: '/partner-portal', icon: Building2, group: 'Ecosystem', permission: 'partner_portal:read' },
  { title: 'Provisioning', href: '/provisioning', icon: ActivityIcon, group: 'Ecosystem', permission: 'provisioning:read' },
  { title: 'Plans', href: '/plans', icon: Boxes, group: 'Commercial', permission: 'plans:read' },
  { title: 'Entitlements', href: '/entitlements', icon: BadgeCheck, group: 'Commercial', permission: 'entitlements:read' },
  { title: 'Access', href: '/access', icon: ShieldCheck, group: 'Governance', permission: 'access:manage' },
  { title: 'Activity', href: '/activity', icon: FileClock, group: 'Governance', permission: 'audit:read' },
];
const routePermissions: Record<string, string> = Object.fromEntries(navItems.map(({ href, permission }) => [href, permission]));
const hasPermission = (permissions: string[] | undefined, required: string) =>
  !!permissions && (permissions.includes('*') || permissions.includes(required));
const pageTitle: Record<string, string> = {
  '/dashboard': 'Overview', '/products': 'Product registry', '/modules': 'Module catalog',
  '/partners': 'Partner network', '/customers': 'Customer records', '/access': 'Access control',
  '/activity': 'Audit activity', '/plans': 'Product plans', '/entitlements': 'Entitlements',
  '/submodules': 'Submodule catalog',
  '/partner-portal': 'Partner operations', '/partner-portal/customers/new': 'New customer onboarding',
  '/provisioning': 'Provisioning operations',
  '/partner-portal/provisioning': 'Partner provisioning operation',
};

function HomePage() {
  const { isLoaded, isSignedIn } = useAuth();
  if (isLoaded && isSignedIn) return <Redirect to="/dashboard" />;
  return (
    <main className="min-h-[100dvh] bg-[#f7f5ee] text-[#26313a] overflow-hidden">
      <header className="relative z-10 flex items-center justify-between max-w-[1440px] mx-auto px-6 md:px-12 py-7">
        <Brand dark />
        <div className="flex items-center gap-3">
          <Link href="/sign-in" className="text-sm font-semibold px-4 py-2.5 rounded-lg hover:bg-[#eae7dc] transition-colors" data-testid="link-sign-in">Sign in</Link>
          <Link href="/sign-up" className="text-sm font-semibold px-5 py-2.5 rounded-lg bg-[#326c5c] text-[#fffdf8] hover:bg-[#28594b] transition-colors" data-testid="link-sign-up">Create account</Link>
        </div>
      </header>
      <section className="relative max-w-[1440px] mx-auto px-6 md:px-12 pt-16 md:pt-24 pb-28">
        <div className="absolute right-[-4rem] top-8 w-[52vw] h-[52vw] max-h-[720px] max-w-[720px] rounded-full border border-[#dedbcf] opacity-70" />
        <div className="absolute right-[4rem] top-24 w-[36vw] h-[36vw] max-h-[500px] max-w-[500px] rounded-full border border-[#dedbcf] opacity-70" />
        <div className="relative max-w-4xl">
          <div className="flex items-center gap-3 mb-8">
            <span className="w-8 h-px bg-[#326c5c]" />
            <span className="font-mono uppercase tracking-[.17em] text-[11px] text-[#326c5c]">Growgine / Company systems</span>
          </div>
          <h1 className="font-display text-[clamp(3.5rem,8.8vw,8.4rem)] leading-[.92] tracking-[-.075em] font-semibold max-w-5xl">
            One clear view<br /><span className="text-[#326c5c]">of what you’re</span><br />building.
          </h1>
          <div className="flex flex-col md:flex-row md:items-end gap-8 mt-12 max-w-4xl">
            <p className="text-lg md:text-xl leading-relaxed text-[#636d6b] max-w-lg">
              A steady hand on a growing ecosystem. Govern products, modules, partners, customers and access from one trusted operations workspace.
            </p>
            <Link href="/sign-in" className="inline-flex items-center justify-center gap-3 bg-[#26313a] text-[#f7f5ee] px-6 py-4 rounded-xl font-semibold hover:bg-[#326c5c] transition-colors w-fit" data-testid="link-open-control-tower">
              Open Control Tower <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>
      <section className="bg-[#26313a] text-[#f7f5ee] py-16 md:py-20">
        <div className="max-w-[1440px] mx-auto px-6 md:px-12 grid md:grid-cols-[1fr_2fr] gap-12 items-start">
          <div><p className="font-mono text-[11px] uppercase tracking-[.16em] text-[#d2b878]">The operating layer</p><h2 className="font-display text-4xl md:text-5xl tracking-tight mt-5">Built for a<br />multi-product world.</h2></div>
          <div className="grid sm:grid-cols-3 gap-7">
            <ProductPreview name="Growgine AI" label="Active product" description="AI tools and capabilities in the Growgine ecosystem." mark="G" />
            <ProductPreview name="Ashraya BuildOS" label="Active product" description="Construction operations, grounded in practical workflows." mark="A" />
            <ProductPreview name="Growdine" label="Planned" description="On the horizon. Not yet available in the registry." mark="—" planned />
          </div>
        </div>
      </section>
      <section className="max-w-[1440px] mx-auto px-6 md:px-12 py-20 md:py-28">
        <div className="grid md:grid-cols-[.8fr_1.2fr] gap-16">
          <div><p className="font-mono text-[11px] uppercase tracking-[.16em] text-[#326c5c]">A reliable source of truth</p><h2 className="font-display text-4xl md:text-6xl tracking-[-.05em] mt-6">The details stay connected.</h2></div>
          <div className="grid sm:grid-cols-2 gap-x-12 gap-y-10">
            <Feature icon={<Boxes />} title="Product registry" text="Keep product definitions, lifecycle status and module relationships in one place." />
            <Feature icon={<Building2 />} title="Partner & customer records" text="See the organizations that make the ecosystem work, with clear ownership." />
            <Feature icon={<Fingerprint />} title="Thoughtful access" text="Review roles, permissions and invitations with a clear line of accountability." />
            <Feature icon={<FileClock />} title="Immutable activity" text="A durable timeline of changes, with the who, what and when always visible." />
          </div>
        </div>
      </section>
      <footer className="border-t border-[#dedbcf] py-7 px-6 md:px-12 flex flex-col md:flex-row justify-between gap-3 text-sm text-[#737b7e]">
        <span>Growgine Control Tower <span className="font-mono ml-2 text-xs">v1.0</span></span>
        <span>One ecosystem. Carefully administered.</span>
      </footer>
    </main>
  );
}
function ProductPreview({ name, label, description, mark, planned }: { name: string; label: string; description: string; mark: string; planned?: boolean }) {
  return <article className={`border-t ${planned ? 'border-[#626d70]' : 'border-[#657d75]' } pt-5`}>
    <div className="flex justify-between items-center mb-6"><span className={`w-9 h-9 grid place-items-center rounded-full border ${planned ? 'border-[#657074] text-[#b9c0bd]' : 'border-[#92a99e] text-[#d2b878]'} font-display`}>{mark}</span><span className={`font-mono text-[9px] uppercase tracking-[.12em] ${planned ? 'text-[#b6bfbd]' : 'text-[#d2b878]'}`}>{label}</span></div>
    <h3 className="font-display text-xl tracking-tight">{name}</h3><p className="text-sm leading-relaxed text-[#b9c0bd] mt-3">{description}</p>
  </article>;
}
function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="border-t border-[#dedbcf] pt-5"><span className="text-[#326c5c]">{icon}</span><h3 className="font-display text-xl mt-5">{title}</h3><p className="mt-2 text-sm leading-relaxed text-[#737b7e]">{text}</p></div>;
}
function Brand({ dark = false }: { dark?: boolean }) {
  return <Link href="/" className={`flex items-center gap-3 ${dark ? 'text-[#26313a]' : 'text-[#f7f5ee]'}`} data-testid="link-brand-home">
    <span className="w-9 h-9 rounded-xl bg-[#326c5c] text-[#fffdf8] grid place-items-center font-display text-lg font-semibold">g</span>
    <span><span className="block font-display font-semibold leading-none tracking-tight">growgine</span><span className={`block mt-1 font-mono uppercase text-[8px] tracking-[.17em] ${dark ? 'text-[#737b7e]' : 'text-[#b9c0bd]'}`}>control tower</span></span>
  </Link>;
}

function SignInPage() {
  return <div className="min-h-[100dvh] flex items-center justify-center bg-[#f7f5ee] px-4 py-10"><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /></div>;
}
function SignUpPage() {
  return <div className="min-h-[100dvh] flex items-center justify-center bg-[#f7f5ee] px-4 py-10"><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} /></div>;
}
function ClerkCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  useEffect(() => {
    let previous: string | null | undefined;
    return addListener(({ user }) => {
      const current = user?.id ?? null;
      if (previous !== undefined && previous !== current) qc.clear();
      previous = current;
    });
  }, [addListener, qc]);
  return null;
}
function ClerkRoutes() {
  const [, setLocation] = useLocation();
  return <ClerkProvider
    publishableKey={clerkPubKey}
    proxyUrl={clerkProxyUrl}
    appearance={clerkAppearance}
    signInUrl={`${basePath}/sign-in`}
    signUpUrl={`${basePath}/sign-up`}
    localization={{
      signIn: { start: { title: 'Welcome back', subtitle: 'Sign in to your operations workspace' } },
      signUp: { start: { title: 'Join Growgine', subtitle: 'Use an authorized email or an existing invitation to access the Control Tower' } },
    }}
    routerPush={(to) => setLocation(stripBase(to))}
    routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
  >
    <QueryClientProvider client={queryClient}>
      <ClerkCacheInvalidator />
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route path="/dashboard"><Guard><Workspace route="/dashboard" /></Guard></Route>
        <Route path="/products"><Guard><Workspace route="/products" /></Guard></Route>
        <Route path="/modules"><Guard><Workspace route="/modules" /></Guard></Route>
        <Route path="/submodules"><Guard><Workspace route="/submodules" /></Guard></Route>
        <Route path="/partners"><Guard><Workspace route="/partners" /></Guard></Route>
        <Route path="/customers"><Guard><Workspace route="/customers" /></Guard></Route>
        <Route path="/plans"><Guard><Workspace route="/plans" /></Guard></Route>
        <Route path="/entitlements"><Guard><Workspace route="/entitlements" /></Guard></Route>
        <Route path="/access"><Guard><Workspace route="/access" /></Guard></Route>
        <Route path="/activity"><Guard><Workspace route="/activity" /></Guard></Route>
        <Route path="/partner-portal"><Guard><Workspace route="/partner-portal" /></Guard></Route>
        <Route path="/partner-portal/customers/new"><Guard><Workspace route="/partner-portal/customers/new" /></Guard></Route>
        <Route path="/partner-portal/customers/:id">{(params) => <Guard><Workspace route={`/partner-portal/customers/${params.id}`} /></Guard>}</Route>
        <Route path="/partner-portal/provisioning/:id">{(params) => <Guard><Workspace route={`/partner-portal/provisioning/${params.id}`} /></Guard>}</Route>
        <Route path="/provisioning"><Guard><Workspace route="/provisioning" /></Guard></Route>
        <Route><NotFoundPage /></Route>
      </Switch>
    </QueryClientProvider>
  </ClerkProvider>;
}
function App() {
  return <WouterRouter base={basePath}><ClerkRoutes /></WouterRouter>;
}
export default App;

function Guard({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const [location] = useLocation();
  const session = useGetControlTowerSession({ query: { queryKey: getGetControlTowerSessionQueryKey(), enabled: !!isSignedIn } });
  if (!isLoaded || (isSignedIn && session.isLoading)) return <LoadingScreen />;
  if (!isSignedIn) return <Redirect to="/" />;
  if (session.isError) return <AccessDenied retry={() => session.refetch()} error />;
  if (!session.data?.authorized) return <AccessDenied />;
  return <>{children}</>;
}
function AccessDenied({ retry, error }: { retry?: () => void; error?: boolean }) {
  const { signOut } = useClerk();
  return <div className="min-h-[100dvh] bg-[#f7f5ee] grid place-items-center p-6"><div className="max-w-md w-full text-center border border-[#dedbcf] bg-[#fffdf8] rounded-2xl p-9 shadow-sm">
    <div className="w-14 h-14 rounded-2xl bg-[#f0e9d7] text-[#8b6d2b] grid place-items-center mx-auto"><LockKeyhole /></div>
    <p className="font-mono text-[10px] tracking-[.17em] uppercase text-[#8b6d2b] mt-6">Restricted workspace</p>
    <h1 className="font-display text-3xl mt-2">{error ? 'Access could not be confirmed' : 'Access not granted'}</h1>
    <p className="text-sm text-[#737b7e] leading-relaxed mt-3">{error ? 'We could not verify your Control Tower profile. Please try again.' : 'Your account is signed in, but it is not authorized for Control Tower. Ask an administrator to review your access.'}</p>
    <div className="flex justify-center gap-3 mt-7">{retry && <button onClick={retry} className="button-secondary" data-testid="button-retry-session">Try again</button>}<button onClick={() => signOut({ redirectUrl: basePath || '/' })} className="button-primary" data-testid="button-sign-out-denied">Sign out</button></div>
  </div></div>;
}
function LoadingScreen() {
  return <div className="min-h-[100dvh] bg-[#f7f5ee] grid place-items-center"><div className="w-72 space-y-3"><div className="h-3 w-24 rounded bg-[#e7e2d5] animate-pulse" /><div className="h-8 w-full rounded bg-[#e7e2d5] animate-pulse" /><div className="h-24 w-full rounded-xl bg-[#ebe7dc] animate-pulse" /></div></div>;
}
function NotFoundPage() {
  return <div className="min-h-[100dvh] grid place-items-center bg-[#f7f5ee] text-[#26313a]"><div className="text-center"><p className="font-mono text-sm text-[#326c5c]">404 / NOT IN THE REGISTRY</p><h1 className="font-display text-4xl mt-3">This route doesn’t exist.</h1><Link href="/" className="inline-flex gap-2 items-center mt-5 text-[#326c5c] font-semibold" data-testid="link-back-home">Return home <ArrowRight size={16} /></Link></div></div>;
}

type ResourceKey = 'products' | 'modules' | 'partners' | 'customers' | 'roles' | 'invitations';
type Field = { key: string; label: string; type?: string; options?: string[]; long?: boolean };
const fields: Record<ResourceKey, Field[]> = {
  products: [
    { key: 'key', label: 'Product key' }, { key: 'name', label: 'Product name' },
    { key: 'description', label: 'Description', long: true }, { key: 'category', label: 'Category' },
    { key: 'industry', label: 'Industry' }, { key: 'domain', label: 'Domain' },
    { key: 'version', label: 'Version' }, { key: 'sourceUrl', label: 'Source URL' },
    { key: 'status', label: 'Lifecycle status', options: ['draft', 'planned', 'registered', 'suspended', 'retired'] },
  ],
  modules: [
    { key: 'key', label: 'Module key' }, { key: 'name', label: 'Module name' },
    { key: 'description', label: 'Description', long: true }, { key: 'category', label: 'Category' },
    { key: 'version', label: 'Version' }, { key: 'status', label: 'Status', options: ['draft', 'registered', 'suspended', 'retired'] },
    { key: 'dependencies', label: 'Dependencies · comma separated' }, { key: 'permissions', label: 'Permissions · comma separated' },
    { key: 'productIds', label: 'Associated product IDs · comma separated' },
  ],
  partners: [
    { key: 'name', label: 'Partner name' }, { key: 'businessName', label: 'Business name' },
    { key: 'contactEmail', label: 'Contact email', type: 'email' }, { key: 'parentPartnerId', label: 'Parent partner (optional)' },
    { key: 'tier', label: 'Partner tier' },
    { key: 'status', label: 'Status', options: ['active', 'suspended'] },
  ],
  customers: [
    { key: 'organizationName', label: 'Organization name' }, { key: 'contactName', label: 'Contact name' },
    { key: 'contactEmail', label: 'Contact email', type: 'email' }, { key: 'partnerId', label: 'Partner ID' },
    { key: 'customerType', label: 'Customer type' },
    { key: 'notes', label: 'Notes', long: true }, { key: 'status', label: 'Status', options: ['active', 'suspended'] },
  ],
  roles: [
    { key: 'key', label: 'Role key' }, { key: 'name', label: 'Role name' }, { key: 'description', label: 'Description', long: true },
    { key: 'permissions', label: 'Permissions · comma separated' },
  ],
  invitations: [{ key: 'email', label: 'Invitee email', type: 'email' }, { key: 'roleKey', label: 'Role key' }],
};
const labels: Record<ResourceKey, string> = { products: 'product', modules: 'module', partners: 'partner', customers: 'customer', roles: 'role', invitations: 'invitation' };

function Workspace({ route }: { route: string }) {
  const [mobileNav, setMobileNav] = useState(false);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<{ resource: ResourceKey; item?: any } | null>(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const qc = useQueryClient();
  const session = useGetControlTowerSession({ query: { queryKey: getGetControlTowerSessionQueryKey() } });
  const permissions: string[] = session.data?.permissions || [];
  const can = (permission: string) => hasPermission(permissions, permission);
  const overviewQ = useGetControlTowerOverview({ query: { queryKey: getGetControlTowerOverviewQueryKey(), enabled: route === '/dashboard' && can('registry:read') } });
  const activityQ = useListControlTowerActivity({ limit: 80 }, { query: { queryKey: getListControlTowerActivityQueryKey({ limit: 80 }), enabled: route === '/activity' && can('audit:read') } });
  const productsQ = useListControlTowerProducts({ query: { queryKey: getListControlTowerProductsQueryKey(), enabled: can('registry:read') && (route === '/products' || route === '/modules' || route === '/dashboard') } });
  const modulesQ = useListControlTowerModules({ query: { queryKey: getListControlTowerModulesQueryKey(), enabled: can('registry:read') && (route === '/modules' || route === '/dashboard') } });
  const partnersQ = useListControlTowerPartners({ query: { queryKey: getListControlTowerPartnersQueryKey(), enabled: can('partners:manage') && (route === '/partners' || route === '/dashboard') } });
  const customersQ = useListControlTowerCustomers({ query: { queryKey: getListControlTowerCustomersQueryKey(), enabled: can('customers:manage') && (route === '/customers' || route === '/dashboard') } });
  const rolesQ = useListControlTowerRoles({ query: { queryKey: getListControlTowerRolesQueryKey(), enabled: route === '/access' && can('access:manage') } });
  const invitesQ = useListControlTowerInvitations({ query: { queryKey: getListControlTowerInvitationsQueryKey(), enabled: route === '/access' && can('access:manage') } });
  const membersQ = useListControlTowerMembers({ query: { queryKey: getListControlTowerMembersQueryKey(), enabled: route === '/access' && can('access:manage') } });

  const createProduct = useCreateControlTowerProduct(), updateProduct = useUpdateControlTowerProduct();
  const createModule = useCreateControlTowerModule(), updateModule = useUpdateControlTowerModule();
  const createPartner = useCreateControlTowerPartner(), updatePartner = useUpdateControlTowerPartner();
  const createCustomer = useCreateControlTowerCustomer(), updateCustomer = useUpdateControlTowerCustomer();
  const createRole = useCreateControlTowerRole(), updateRole = useUpdateControlTowerRole();
  const createInvitation = useCreateControlTowerInvitation(), updateInvitation = useUpdateControlTowerInvitation();
  const updateMember = useUpdateControlTowerMember();

  const busy = [createProduct, updateProduct, createModule, updateModule, createPartner, updatePartner, createCustomer, updateCustomer, createRole, updateRole, createInvitation, updateInvitation, updateMember].some((m) => m.isPending);
  const onSaved = (message: string, resource: ResourceKey) => {
    void qc.invalidateQueries({ queryKey: getGetControlTowerOverviewQueryKey() });
    void qc.invalidateQueries({ queryKey: getListControlTowerActivityQueryKey({ limit: 80 }) });
    const queryKeys: Record<ResourceKey, readonly unknown[]> = {
      products: getListControlTowerProductsQueryKey(), modules: getListControlTowerModulesQueryKey(),
      partners: getListControlTowerPartnersQueryKey(), customers: getListControlTowerCustomersQueryKey(),
      roles: getListControlTowerRolesQueryKey(), invitations: getListControlTowerInvitationsQueryKey(),
    };
    void qc.invalidateQueries({ queryKey: queryKeys[resource] });
    setModal(null); setFormError(''); setNotice(message); window.setTimeout(() => setNotice(''), 3500);
  };
  const save = (resource: ResourceKey, values: Record<string, any>, item?: any) => {
    setFormError('');
    const data: Record<string, any> = {};
    fields[resource].forEach(({ key }) => {
      if (item && key === 'key') return;
      if (values[key] !== undefined) data[key] = values[key];
    });
    ['tier', 'customerType'].forEach((key) => {
      if (data[key] === '') delete data[key];
    });
    ['dependencies', 'permissions', 'productIds'].forEach((key) => {
      if (typeof data[key] === 'string') data[key] = data[key].split(',').map((v: string) => v.trim()).filter(Boolean);
    });
    const nullableFields: Record<ResourceKey, string[]> = {
      products: ['description', 'category', 'industry', 'domain', 'version', 'sourceUrl'],
      modules: ['description', 'category', 'version'],
      partners: ['businessName', 'contactEmail', 'parentPartnerId'],
      customers: ['contactName', 'contactEmail', 'partnerId', 'notes'],
      roles: ['description'],
      invitations: [],
    };
    nullableFields[resource].forEach((key) => { if (data[key] === '') data[key] = null; });
    if (resource === 'products') {
      if (item) updateProduct.mutate({ id: item.id, data } as any, { onSuccess: () => onSaved('Product updated', resource) });
      else createProduct.mutate({ data } as any, { onSuccess: () => onSaved('Product registered', resource) });
    } else if (resource === 'modules') {
      if (item) updateModule.mutate({ id: item.id, data } as any, { onSuccess: () => onSaved('Module updated', resource) });
      else createModule.mutate({ data } as any, { onSuccess: () => onSaved('Module registered', resource) });
    } else if (resource === 'partners') {
      const onError = (error: unknown) => {
        const apiError = error as { status?: number; data?: { error?: unknown } };
        setFormError(
          apiError.status && apiError.status < 500 && typeof apiError.data?.error === 'string'
            ? apiError.data.error
            : 'Partner could not be saved. Choose a listed parent or leave it blank for a top-level partner.',
        );
      };
      if (item) updatePartner.mutate({ id: item.id, data } as any, { onSuccess: () => onSaved('Partner updated', resource), onError });
      else createPartner.mutate({ data } as any, { onSuccess: () => onSaved('Partner added', resource), onError });
    } else if (resource === 'customers') {
      if (item) updateCustomer.mutate({ id: item.id, data } as any, { onSuccess: () => onSaved('Customer updated', resource) });
      else createCustomer.mutate({ data } as any, { onSuccess: () => onSaved('Customer added', resource) });
    } else if (resource === 'roles') {
      if (item) updateRole.mutate({ key: item.key, data } as any, { onSuccess: () => onSaved('Role updated', resource) });
      else createRole.mutate({ data } as any, { onSuccess: () => onSaved('Role created', resource) });
    } else if (item) {
      updateInvitation.mutate({ id: item.id, data } as any, { onSuccess: () => onSaved('Invitation updated', resource) });
    } else createInvitation.mutate({ data } as any, { onSuccess: () => onSaved('Invitation record created · no email was sent', resource) });
  };

  const pathname = route;
  const isDashboard = route === '/dashboard';
  const title = pageTitle[route] || (route.startsWith('/partner-portal/customers/') ? 'Customer onboarding' : route.startsWith('/partner-portal/provisioning/') ? 'Partner provisioning operation' : 'Overview');
  const permissionForRoute = route.startsWith('/partner-portal') ? (route.endsWith('/new') ? 'partner_portal:manage' : 'partner_portal:read') : route === '/provisioning' ? 'provisioning:read' : routePermissions[route];
  const routeAllowed = !permissionForRoute || can(permissionForRoute);
  const loading = !routeAllowed ? false : isDashboard ? overviewQ.isLoading : route === '/activity' ? activityQ.isLoading :
    route === '/products' ? productsQ.isLoading : route === '/modules' ? modulesQ.isLoading :
    route === '/partners' ? partnersQ.isLoading : route === '/customers' ? customersQ.isLoading :
    route === '/access' ? rolesQ.isLoading || invitesQ.isLoading || membersQ.isLoading : false;
  const error = !routeAllowed ? false : isDashboard ? overviewQ.isError : route === '/activity' ? activityQ.isError :
    route === '/products' ? productsQ.isError : route === '/modules' ? modulesQ.isError :
    route === '/partners' ? partnersQ.isError : route === '/customers' ? customersQ.isError :
    route === '/access' ? rolesQ.isError || invitesQ.isError || membersQ.isError : false;
  const retry = () => {
    if (route === '/dashboard') void overviewQ.refetch();
    else if (route === '/activity') void activityQ.refetch();
    else if (route === '/products') void productsQ.refetch();
    else if (route === '/modules') void modulesQ.refetch();
    else if (route === '/partners') void partnersQ.refetch();
    else if (route === '/customers') void customersQ.refetch();
    else { void rolesQ.refetch(); void invitesQ.refetch(); void membersQ.refetch(); }
  };
  const updateMemberRecord = (member: any, data: { roleKey?: string; status?: string }) => {
    const memberRole = (rolesQ.data || []).find((role: any) => role.key === member.roleKey);
    const isSystemSuperAdmin = !!memberRole?.isSystem && isSuperAdminRole(memberRole);
    const isCurrentUser = member.userId === session.data?.userId || member.email?.toLowerCase() === session.data?.email?.toLowerCase();
    if (data.roleKey && isCurrentUser && isSystemSuperAdmin) {
      setNotice('The system Super Admin cannot change its own role.');
      return;
    }
    updateMember.mutate({ id: member.id, data } as any, {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: getListControlTowerMembersQueryKey() });
        void qc.invalidateQueries({ queryKey: getGetControlTowerOverviewQueryKey() });
        if (isCurrentUser) void qc.invalidateQueries({ queryKey: getGetControlTowerSessionQueryKey() });
        setNotice('Member access updated'); window.setTimeout(() => setNotice(''), 3500);
      },
      onError: () => { setNotice('Member access could not be updated. Please try again.'); },
    });
  };
  const rows = route === '/products' ? productsQ.data || [] : route === '/modules' ? modulesQ.data || [] :
    route === '/partners' ? partnersQ.data || [] : route === '/customers' ? customersQ.data || [] : [];
  const filteredRows = rows.filter((row: any) => JSON.stringify(row).toLowerCase().includes(search.toLowerCase()));
  return <div className="min-h-[100dvh] bg-[#f7f5ee] text-[#26313a] flex">
    <aside className={`fixed md:sticky z-40 top-0 left-0 h-[100dvh] w-[248px] shrink-0 bg-[#26313a] text-[#f7f5ee] flex flex-col transition-transform duration-200 ${mobileNav ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
      <div className="px-6 pt-6 pb-8"><Brand /><div className="mt-8 rounded-xl border border-[#49585d] bg-[#2d3a40] p-3 flex gap-3 items-center"><span className="w-2 h-2 rounded-full bg-[#8ab79c]" /><div><p className="text-[11px] font-semibold">Workspace online</p><p className="font-mono text-[9px] text-[#b9c0bd] mt-1">GROWGINE / ADMIN</p></div></div></div>
      <nav className="px-3 flex-1 overflow-y-auto">
        {['Control', 'Registry', 'Ecosystem', 'Commercial', 'Governance'].map((group) => <div key={group} className="mb-5">
          <p className="px-3 mb-2 font-mono text-[9px] uppercase tracking-[.18em] text-[#93a09e]">{group}</p>
          {navItems.filter((n) => n.group === group && can(n.permission)).map(({ title: itemTitle, href, icon: Icon }) => <Link key={href} href={href} onClick={() => setMobileNav(false)} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] transition-colors ${pathname === href ? 'bg-[#3b514c] text-[#f3d38b]' : 'text-[#d1d6d2] hover:bg-[#34444a] hover:text-white'}`} data-testid={`nav-${href.slice(1)}`}>
            <Icon size={16} strokeWidth={1.8} /><span className="flex-1">{itemTitle}</span>{pathname === href && <span className="w-1 h-1 bg-[#f3d38b] rounded-full" />}
          </Link>)}
        </div>)}
      </nav>
      <div className="border-t border-[#3b494f] p-4">
        <div className="flex items-center gap-3 p-2 rounded-lg"><span className="w-8 h-8 rounded-full bg-[#d2b878] text-[#26313a] grid place-items-center text-xs font-semibold">{(session.data?.displayName || session.data?.email || 'G').slice(0, 1).toUpperCase()}</span><div className="min-w-0 flex-1"><p className="text-xs font-semibold truncate">{session.data?.displayName || session.data?.email || 'Workspace owner'}</p><p className="text-[10px] text-[#aab3af] truncate">{session.data?.roleName || 'Control Tower'}</p></div><LogoutButton /></div>
        <p className="font-mono text-[9px] text-[#82908e] mt-3 px-2">GROWGINE CONTROL TOWER · 01</p>
      </div>
    </aside>
    {mobileNav && <button aria-label="Close navigation" onClick={() => setMobileNav(false)} className="fixed inset-0 z-30 bg-[#172127]/40 md:hidden" data-testid="button-close-nav" />}
    <main className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 h-[68px] border-b border-[#e3dfd4] bg-[#f7f5ee]/95 backdrop-blur flex items-center justify-between px-5 md:px-9">
        <div className="flex items-center gap-3"><button className="md:hidden text-[#526166]" onClick={() => setMobileNav(true)} aria-label="Open navigation" data-testid="button-open-nav"><Menu size={20} /></button><div><p className="font-mono text-[9px] uppercase tracking-[.15em] text-[#77817e]">Control Tower <span className="mx-1">/</span> {title}</p><h1 className="font-display text-lg font-semibold mt-0.5">{title}</h1></div></div>
        <div className="flex items-center gap-3"><span className="hidden sm:flex items-center gap-2 text-[11px] text-[#707a79] font-mono"><span className="w-1.5 h-1.5 rounded-full bg-[#548b70]" />SECURE SESSION</span><button className="w-9 h-9 rounded-full border border-[#e0dbd0] bg-[#fffdf8] text-[#64716f] grid place-items-center" title="Help" data-testid="button-help" onClick={() => setNotice('For access assistance, contact your Control Tower administrator.')}><CircleHelp size={16} /></button></div>
      </header>
      <div className="max-w-[1440px] mx-auto px-5 md:px-9 py-8 md:py-10">
        {notice && <div className="mb-5 px-4 py-3 rounded-xl bg-[#e7eee7] border border-[#c5d5c7] text-sm flex justify-between items-center rise" role="status" data-testid="status-notice">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notice"><X size={15} /></button></div>}
         {!routeAllowed ? <PermissionRequired /> : loading ? <WorkspaceSkeleton /> : error ? <ErrorPanel retry={retry} /> :
           isDashboard ? <Dashboard overview={overviewQ.data} activity={overviewQ.data?.recentActivity || []} products={productsQ.data || []} modules={modulesQ.data || []} partners={partnersQ.data || []} customers={customersQ.data || []} permissions={permissions} />
             : route === '/activity' ? <ActivityPage events={activityQ.data || []} />
             : route === '/plans' ? <PlansPage canManage={can('plans:manage')} canApprove={can('plans:approve')} />
                 : route === '/entitlements' ? <EntitlementsPage canManage={can('entitlements:manage')} />
                   : route === '/submodules' ? <SubmodulesPage canManage={can('registry:manage')} />
             : route === '/partner-portal' ? <PartnerPortalPage canManage={can('partner_portal:manage')} />
             : route === '/partner-portal/customers/new' ? <PartnerCustomerNewPage />
             : route.startsWith('/partner-portal/customers/') ? <PartnerCustomerDetailPage id={route.split('/').pop() || ''} canManage={can('partner_portal:manage')} />
             : route.startsWith('/partner-portal/provisioning/') ? <PartnerOperationDetailPage id={route.split('/').pop() || ''} canManage={can('partner_portal:manage')} />
             : route === '/provisioning' ? <ProvisioningPage canManage={can('provisioning:manage')} />
             : route === '/access' ? <><AccessPage roles={rolesQ.data || []} invitations={invitesQ.data || []} members={membersQ.data || []} session={session.data} memberUpdating={updateMember.isPending} onMemberUpdate={updateMemberRecord} onCreateRole={() => setModal({ resource: 'roles' })} onEditRole={(item: any) => setModal({ resource: 'roles', item })} onCreateInvitation={() => setModal({ resource: 'invitations' })} onRevoke={(item: any) => save('invitations', { status: 'revoked' }, item)} />{can('partners:read') && <PartnerAccessAssignments />}</>
                : <RegistryPage route={route} rows={filteredRows} search={search} setSearch={setSearch} onCreate={(resource) => setModal({ resource })} onEdit={(resource, item) => setModal({ resource, item })} products={productsQ.data || []} modules={modulesQ.data || []} />}
        {route === '/partners' && routeAllowed && <PartnerGovernance canManage={can('branding:manage')} />}
      </div>
    </main>
    {modal && <RecordModal resource={modal.resource} item={modal.item} partners={partnersQ.data || []} error={formError} busy={busy} onClose={() => { setModal(null); setFormError(''); }} onSave={(values) => save(modal.resource, values, modal.item)} />}
  </div>;
}
function LogoutButton() {
  const { signOut } = useClerk();
  return <button onClick={() => void signOut({ redirectUrl: basePath || '/' })} title="Sign out" className="text-[#aab3af] hover:text-white" data-testid="button-sign-out"><LogOut size={15} /></button>;
}
function WorkspaceSkeleton() {
  return <div className="space-y-6 animate-pulse"><div className="h-20 rounded-2xl bg-[#e9e5da]" /><div className="grid md:grid-cols-3 gap-4"><div className="h-36 rounded-2xl bg-[#e9e5da]" /><div className="h-36 rounded-2xl bg-[#e9e5da]" /><div className="h-36 rounded-2xl bg-[#e9e5da]" /></div><div className="h-64 rounded-2xl bg-[#e9e5da]" /></div>;
}
function ErrorPanel({ retry }: { retry: () => void }) {
  return <div className="rounded-2xl bg-[#fffdf8] border border-[#e3dfd4] p-10 text-center"><div className="w-12 h-12 mx-auto grid place-items-center rounded-xl bg-[#f7e9e5] text-[#a85248]"><ActivityIcon /></div><h2 className="font-display text-2xl mt-4">Couldn’t load this view</h2><p className="text-sm text-[#737b7e] mt-2">The registry did not respond. Your records remain unchanged.</p><button className="button-secondary mt-5" onClick={retry} data-testid="button-retry">Retry request</button></div>;
}
function PermissionRequired() {
  return <div className="rounded-2xl bg-[#fffdf8] border border-[#e3dfd4] p-10 text-center"><div className="w-12 h-12 mx-auto grid place-items-center rounded-xl bg-[#f0e9d7] text-[#8b6d2b]"><LockKeyhole size={19} /></div><h2 className="font-display text-2xl mt-4">This view isn’t included in your role</h2><p className="text-sm text-[#737b7e] mt-2">Ask a Control Tower administrator if you need access to this area.</p></div>;
}
function Dashboard({ overview, activity, products, modules, partners, customers, permissions }: { overview: any; activity: any[]; products: any[]; modules: any[]; partners: any[]; customers: any[]; permissions: string[] }) {
  const stats = [
    { label: 'Products', value: overview?.productCount ?? products.length, foot: 'Across the ecosystem', icon: Package, tone: 'green', permission: 'registry:read' },
    { label: 'Modules', value: overview?.moduleCount ?? modules.length, foot: 'Registered capabilities', icon: Layers3, tone: 'gold', permission: 'registry:read' },
    { label: 'Partners', value: overview?.partnerCount ?? partners.length, foot: 'In the network', icon: Building2, tone: 'blue', permission: 'partners:manage' },
    { label: 'Customers', value: overview?.customerCount ?? customers.length, foot: 'Organizations tracked', icon: Users, tone: 'rose', permission: 'customers:manage' },
  ].filter((stat) => hasPermission(permissions, stat.permission));
  return <div className="space-y-8 rise">
    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5"><div><p className="eyebrow">Company systems / live registry</p><h2 className="font-display text-3xl md:text-4xl tracking-[-.04em] mt-3">Good morning. Here’s the lay of the land.</h2><p className="text-sm text-[#737b7e] mt-2">Your ecosystem, at a glance. Everything in its place.</p></div><div className="flex gap-2"><Link href="/products" className="button-secondary" data-testid="link-view-products">Explore registry <ArrowRight size={15} /></Link></div></div>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4">{stats.map((s, i) => <div key={s.label} className={`panel p-5 md:p-6 rise delay-${i}`}><div className="flex justify-between items-start"><span className="font-mono text-[10px] uppercase tracking-[.14em] text-[#707a79]">{s.label}</span><s.icon size={17} className={s.tone === 'green' ? 'text-[#326c5c]' : s.tone === 'gold' ? 'text-[#9b7b31]' : s.tone === 'blue' ? 'text-[#526e80]' : 'text-[#ae6957]'} /></div><p className="font-display text-4xl mt-5 tracking-tight" data-testid={`metric-${s.label.toLowerCase()}`}>{s.value}</p><p className="text-[11px] text-[#858c87] mt-1">{s.foot}</p></div>)}</div>
     {(hasPermission(permissions, 'audit:read') || hasPermission(permissions, 'access:manage')) && <div className="grid xl:grid-cols-[1.35fr_.65fr] gap-5">
       {hasPermission(permissions, 'audit:read') &&
      <section className="panel overflow-hidden"><div className="flex items-center justify-between p-5 md:px-7 border-b border-[#e8e4d9]"><div><p className="eyebrow">Recent changes</p><h3 className="font-display text-xl mt-1">The latest in your ecosystem</h3></div><Link href="/activity" className="text-xs font-semibold flex items-center gap-2 text-[#326c5c]" data-testid="link-full-activity">Full timeline <ArrowRight size={14} /></Link></div><ActivityList events={activity.slice(0, 6)} /></section>
       }
       {hasPermission(permissions, 'access:manage') &&
      <section className="panel p-5 md:p-6 flex flex-col"><div className="flex items-start justify-between"><div><p className="eyebrow">Access pulse</p><h3 className="font-display text-xl mt-1">People & permissions</h3></div><ShieldCheck size={18} className="text-[#326c5c]" /></div><div className="flex items-end gap-3 mt-8"><span className="font-display text-5xl">{overview?.activeUserCount ?? '—'}</span><span className="text-xs text-[#737b7e] pb-2">active users</span></div><div className="h-px bg-[#e8e4d9] my-6" /><div className="flex justify-between items-center"><div><p className="font-display text-2xl">{overview?.pendingInvitationCount ?? '—'}</p><p className="text-xs text-[#737b7e] mt-1">pending invitations</p></div><Link href="/access" className="button-icon" title="Manage access" data-testid="link-manage-access"><ArrowUpRight size={17} /></Link></div><Link href="/access" className="mt-auto pt-8 text-xs text-[#326c5c] font-semibold flex items-center gap-2">Review access <ArrowRight size={14} /></Link></section>
       }
     </div>}
    <section className="grid lg:grid-cols-[1fr_1.3fr] gap-5">
      <div className="panel p-5 md:p-6"><p className="eyebrow">Portfolio map</p><h3 className="font-display text-xl mt-1">Product status</h3><div className="mt-6 space-y-4">{products.length ? products.slice(0, 5).map((p: any) => <div key={p.id} className="flex items-center gap-3"><span className={`w-2 h-2 rounded-full ${p.status === 'registered' ? 'bg-[#548b70]' : p.status === 'planned' ? 'bg-[#d2b878]' : 'bg-[#b67861]'}`} /><span className="text-sm flex-1 font-medium">{p.name}</span><span className="pill capitalize">{p.status}</span></div>) : <EmptyInline text="No products are registered yet." />}</div></div>
      <div className="panel p-5 md:p-6 relative overflow-hidden bg-[#e8eee8]"><div className="relative z-10 max-w-md"><p className="eyebrow text-[#326c5c]">In the pipeline</p><h3 className="font-display text-3xl mt-3 tracking-tight">Growdine is planned.</h3><p className="text-sm text-[#63716c] mt-3 leading-relaxed">It’s on the roadmap, not in the product registry yet. No active modules or integrations are represented here.</p><span className="mt-6 inline-flex items-center gap-2 border border-[#a8b9aa] rounded-full px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#326c5c]"><Sparkles size={12} /> Planned product</span></div><div className="absolute right-[-1.5rem] bottom-[-4rem] w-48 h-48 rounded-full border border-[#c6d4c8]" /><div className="absolute right-8 bottom-6 w-24 h-24 rounded-full border border-[#c6d4c8]" /></div>
    </section>
  </div>;
}
function ActivityPage({ events }: { events: any[] }) {
  return <div className="rise"><div className="mb-7"><p className="eyebrow">Governance / immutable record</p><h2 className="font-display text-3xl mt-3 tracking-tight">Activity timeline</h2><p className="text-sm text-[#737b7e] mt-2">A read-only record of changes across your Control Tower.</p></div><section className="panel"><div className="px-6 py-4 border-b border-[#e8e4d9] flex items-center justify-between"><span className="font-mono uppercase tracking-wider text-[10px] text-[#737b7e]">Latest events</span><span className="pill">{events.length} events</span></div><ActivityList events={events} full /></section></div>;
}
function ActivityList({ events, full = false }: { events: any[]; full?: boolean }) {
  if (!events.length) return <div className="px-6 py-12 text-center"><div className="w-11 h-11 rounded-xl bg-[#f0ede4] text-[#8b928b] mx-auto grid place-items-center"><FileClock size={19} /></div><p className="font-display text-lg mt-4">A quiet timeline</p><p className="text-xs text-[#737b7e] mt-1">Changes will appear here as they happen.</p></div>;
  return <div className="divide-y divide-[#ece8de]">{events.map((e: any, index: number) => <div key={e.id} className={`flex gap-4 px-5 md:px-7 py-4 ${full ? 'items-start' : 'items-center'}`} data-testid={`activity-event-${e.id}`}><div className="w-8 h-8 shrink-0 rounded-full bg-[#e7eee7] text-[#326c5c] grid place-items-center mt-0.5"><ActivityIcon size={14} /></div><div className="min-w-0 flex-1"><p className="text-sm leading-relaxed">{e.summary || `${e.action} ${e.entityType}`}</p><p className="text-[11px] text-[#7d8581] mt-1">{e.actorEmail} <span className="mx-1.5">·</span><span className="capitalize">{e.action} {e.entityType}</span></p></div><time className="font-mono text-[9px] text-[#7d8581] whitespace-nowrap mt-1">{formatDate(e.createdAt)}</time></div>)}</div>;
}
function RegistryPage({ route, rows, search, setSearch, onCreate, onEdit, products, modules }: { route: string; rows: any[]; search: string; setSearch: (v: string) => void; onCreate: (r: ResourceKey) => void; onEdit: (r: ResourceKey, item: any) => void; products: any[]; modules: any[] }) {
  const resource = route.slice(1) as ResourceKey;
  const resourceLabel = labels[resource];
  const description: Record<string, string> = {
    products: 'A canonical register of products, lifecycle and domain ownership.',
    modules: 'Capabilities and dependencies shared across product surfaces.',
    partners: 'Partner organizations and their relationship to your network.',
    customers: 'Customer organizations and their associated partner context.',
  };
  return <div className="rise"><div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-7"><div><p className="eyebrow">Registry / {resourceLabel}</p><h2 className="font-display text-3xl mt-3 tracking-tight">{pageTitle[route]}</h2><p className="text-sm text-[#737b7e] mt-2">{description[resource]}</p></div><button className="button-primary" onClick={() => onCreate(resource)} data-testid={`button-add-${resource}`}><Plus size={16} /> Add {resourceLabel}</button></div>
    {route === '/products' && <div className="panel p-4 md:p-5 mb-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center"><div className="w-10 h-10 rounded-xl bg-[#e7eee7] text-[#326c5c] grid place-items-center"><Package size={18} /></div><div className="flex-1"><p className="font-display text-lg">Three distinct product states.</p><p className="text-xs text-[#737b7e] mt-1">Growgine AI and Ashraya BuildOS are existing products. Growdine is planned and has no modules or integrations.</p></div><span className="pill text-[#8b6d2b] border-[#e4d8b8] bg-[#f5efdE]">Growdine · planned</span></div>}
    {route === '/modules' && <div className="panel p-4 mb-5 flex items-center gap-3 text-xs text-[#6f7975]"><Layers3 size={16} className="text-[#326c5c]" /> Product associations are managed from module records using registered product IDs. Module catalog does not imply integrations.</div>}
    <section className="panel overflow-hidden"><div className="p-4 border-b border-[#e8e4d9] flex flex-col sm:flex-row sm:items-center justify-between gap-3"><span className="font-mono text-[10px] uppercase tracking-wider text-[#737b7e]">{rows.length} {resourceLabel}{rows.length === 1 ? '' : 's'} in registry</span><div className="relative w-full sm:w-64"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a918b]" /><input value={search} onChange={(e) => setSearch(e.target.value)} className="search-input" placeholder={`Search ${resourceLabel}s`} aria-label={`Search ${resourceLabel}s`} data-testid={`input-search-${resource}`} /></div></div>
      {rows.length ? resource === 'products' ? <ProductTable rows={rows} modules={modules} onEdit={(item) => onEdit(resource, item)} /> : resource === 'modules' ? <ModuleTable rows={rows} products={products} onEdit={(item) => onEdit(resource, item)} /> : <SimpleTable resource={resource} rows={rows} onEdit={(item) => onEdit(resource, item)} /> : <EmptyResource resource={resourceLabel} onCreate={() => onCreate(resource)} />}
    </section>
  </div>;
}
function ProductTable({ rows, modules, onEdit }: { rows: any[]; modules: any[]; onEdit: (item: any) => void }) {
  return <div className="overflow-x-auto"><table className="data-table min-w-[720px]"><thead><tr><th>Product</th><th>Domain / category</th><th>Modules</th><th>Version</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{rows.map((p) => <tr key={p.id} data-testid={`row-product-${p.id}`}><td><div className="font-semibold text-sm">{p.name}</div><div className="font-mono text-[10px] text-[#7b8580] mt-1">{p.key}</div></td><td><div className="text-xs">{p.domain || '—'}</div><div className="text-[10px] text-[#808984] mt-1">{p.category || p.industry || 'No category'}</div></td><td><span className="font-mono text-xs">{(p.moduleIds || []).length || modules.filter((m: any) => m.productIds?.includes(p.id)).length}</span><span className="text-[10px] text-[#858c87] ml-1">linked</span></td><td className="font-mono text-xs">{p.version || '—'}</td><td><StatusPill status={p.status} /></td><td><button onClick={() => onEdit(p)} className="row-action" data-testid={`button-edit-product-${p.id}`}>Edit <ArrowUpRight size={13} /></button></td></tr>)}</tbody></table></div>;
}
function ModuleTable({ rows, products, onEdit }: { rows: any[]; products: any[]; onEdit: (item: any) => void }) {
  return <div className="overflow-x-auto"><table className="data-table min-w-[760px]"><thead><tr><th>Module</th><th>Category</th><th>Products</th><th>Dependencies</th><th>Permissions</th><th>Status</th><th /></tr></thead><tbody>{rows.map((m) => <tr key={m.id} data-testid={`row-module-${m.id}`}><td><div className="font-semibold text-sm">{m.name}</div><div className="font-mono text-[10px] text-[#7b8580] mt-1">{m.key} · {m.version || 'unversioned'}</div></td><td className="text-xs">{m.category || '—'}</td><td><div className="flex flex-wrap gap-1 max-w-[180px]">{(m.productIds || []).map((id: string) => <span key={id} className="tag">{products.find((p: any) => p.id === id)?.name || id}</span>)}{!m.productIds?.length && <span className="text-[10px] text-[#858c87]">Unassigned</span>}</div></td><td className="font-mono text-xs">{m.dependencies?.length || 0}</td><td className="font-mono text-xs">{m.permissions?.length || 0}</td><td><StatusPill status={m.status} /></td><td><button onClick={() => onEdit(m)} className="row-action" data-testid={`button-edit-module-${m.id}`}>Edit <ArrowUpRight size={13} /></button></td></tr>)}</tbody></table></div>;
}
function SimpleTable({ resource, rows, onEdit }: { resource: ResourceKey; rows: any[]; onEdit: (item: any) => void }) {
  const cols: Record<string, string[]> = {
    partners: ['name', 'businessName', 'contactEmail', 'parentPartnerId', 'status'],
    customers: ['organizationName', 'contactName', 'contactEmail', 'partnerId', 'status'],
  };
  const headers: Record<string, string> = { name: 'Partner', businessName: 'Business', contactEmail: 'Contact email', parentPartnerId: 'Parent', organizationName: 'Organization', contactName: 'Contact', partnerId: 'Partner', status: 'Status' };
  return <div className="overflow-x-auto"><table className="data-table min-w-[680px]"><thead><tr>{cols[resource].map((c) => <th key={c}>{headers[c]}</th>)}<th /></tr></thead><tbody>{rows.map((r) => <tr key={r.id} data-testid={`row-${resource}-${r.id}`}>{cols[resource].map((c) => <td key={c}>{c === 'status' ? <StatusPill status={r[c]} /> : <span className={c.toLowerCase().includes('email') ? 'text-xs text-[#326c5c]' : 'text-xs'}>{r[c] || '—'}</span>}</td>)}<td><button onClick={() => onEdit(r)} className="row-action" data-testid={`button-edit-${resource}-${r.id}`}>Edit <ArrowUpRight size={13} /></button></td></tr>)}</tbody></table></div>;
}
function AccessPage({ roles, invitations, members, session, memberUpdating, onMemberUpdate, onCreateRole, onEditRole, onCreateInvitation, onRevoke }: { roles: any[]; invitations: any[]; members: any[]; session: any; memberUpdating: boolean; onMemberUpdate: (member: any, data: { roleKey?: string; status?: string }) => void; onCreateRole: () => void; onEditRole: (r: any) => void; onCreateInvitation: () => void; onRevoke: (r: any) => void }) {
  return <div className="rise"><div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-7"><div><p className="eyebrow">Governance / identity</p><h2 className="font-display text-3xl mt-3 tracking-tight">Access control</h2><p className="text-sm text-[#737b7e] mt-2">Roles define permissions. Invitees claim access after verifying the matching email.</p></div><button className="button-primary" onClick={onCreateInvitation} data-testid="button-invite-user"><Plus size={16} /> Create access invite</button></div>
    <section className="panel overflow-hidden mb-5">
      <div className="p-5 border-b border-[#e8e4d9] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div><p className="eyebrow">Member directory</p><h3 className="font-display text-xl mt-1">People with access</h3></div>
        <span className="pill">{members.length} {members.length === 1 ? 'member' : 'members'}</span>
      </div>
      {!members.length ? <EmptyInline text="No members have access yet." /> : <div className="overflow-x-auto"><table className="data-table min-w-[780px]">
        <thead><tr><th>Member</th><th>Role</th><th>Status</th><th>Joined</th></tr></thead>
        <tbody>{members.map((member: any) => {
          const currentUser = member.userId === session?.userId || member.email?.toLowerCase() === session?.email?.toLowerCase();
          const role = roles.find((r: any) => r.key === member.roleKey);
          const protectedSelf = currentUser && !!role?.isSystem && isSuperAdminRole(role);
          return <tr key={member.id} data-testid={`row-member-${member.id}`}>
            <td><div className="flex items-center gap-3"><span className="w-8 h-8 shrink-0 rounded-full bg-[#e7eee7] text-[#326c5c] grid place-items-center font-semibold text-xs">{(member.displayName || member.email || 'M').slice(0, 1).toUpperCase()}</span><div><div className="text-xs font-semibold">{member.displayName || member.email}</div><div className="text-[10px] text-[#808984] mt-1">{member.email}{currentUser && <span className="ml-2 text-[#326c5c]">You</span>}</div></div></div></td>
            <td><div className="flex items-center gap-2"><select aria-label={`Role for ${member.email}`} value={member.roleKey} disabled={protectedSelf || memberUpdating} onChange={(e) => onMemberUpdate(member, { roleKey: e.target.value })} className={`control-select ${protectedSelf ? 'opacity-65 cursor-not-allowed' : ''}`} data-testid={`select-member-role-${member.id}`}>
              {roles.map((r: any) => <option key={r.key} value={r.key}>{r.name}</option>)}
            </select>{protectedSelf && <span className="text-[9px] text-[#7d8581] whitespace-nowrap" title="The system Super Admin cannot change its own role.">Protected</span>}</div></td>
            <td><select aria-label={`Status for ${member.email}`} value={member.status} disabled={memberUpdating} onChange={(e) => onMemberUpdate(member, { status: e.target.value })} className="control-select" data-testid={`select-member-status-${member.id}`}><option value="active">Active</option><option value="suspended">Suspended</option></select></td>
            <td className="font-mono text-[10px] text-[#7d8581]">{formatDate(member.createdAt)}</td>
          </tr>;
        })}</tbody>
      </table></div>}
    </section>
    <div className="grid xl:grid-cols-[1fr_1.2fr] gap-5">
      <section className="panel overflow-hidden"><div className="p-5 border-b border-[#e8e4d9] flex justify-between items-center"><div><p className="eyebrow">Permission sets</p><h3 className="font-display text-xl mt-1">Roles</h3></div><button className="button-small" onClick={onCreateRole} data-testid="button-create-role"><Plus size={14} /> New role</button></div>
        {!roles.length ? <EmptyInline text="No roles are available." /> : <div className="divide-y divide-[#ece8de]">{roles.map((r: any) => <div key={r.key} className="p-5" data-testid={`role-${r.key}`}><div className="flex justify-between items-start gap-3"><div><div className="flex items-center gap-2"><h4 className="font-semibold text-sm">{r.name}</h4>{r.isSystem && <span className="pill">System</span>}</div><p className="font-mono text-[10px] text-[#7b8580] mt-1">{r.key}</p></div><button onClick={() => onEditRole(r)} className="row-action" data-testid={`button-edit-role-${r.key}`}>Edit <ArrowUpRight size={13} /></button></div><p className="text-xs text-[#737b7e] mt-3">{r.description || 'No description provided.'}</p><div className="flex flex-wrap gap-1.5 mt-3">{(r.permissions || []).slice(0, 5).map((p: string) => <span className="tag" key={p}>{p}</span>)}{r.permissions?.length > 5 && <span className="tag">+{r.permissions.length - 5}</span>}</div></div>)}</div>}
      </section>
      <section className="panel overflow-hidden"><div className="p-5 border-b border-[#e8e4d9] flex items-center justify-between"><div><p className="eyebrow">Invitation ledger</p><h3 className="font-display text-xl mt-1">Invitations</h3></div><span className="pill">{invitations.filter((i: any) => i.status === 'pending').length} pending</span></div>
        {!invitations.length ? <EmptyInline text="No invitation records yet." /> : <div className="overflow-x-auto"><table className="data-table min-w-[580px]"><thead><tr><th>Invitee</th><th>Role</th><th>Status</th><th>Created</th><th /></tr></thead><tbody>{invitations.map((i: any) => <tr key={i.id} data-testid={`row-invitation-${i.id}`}><td><div className="text-xs font-medium">{i.email}</div><div className="text-[10px] text-[#858c87] mt-1">by {i.invitedByEmail}</div></td><td className="font-mono text-xs">{i.roleKey}</td><td><StatusPill status={i.status} /></td><td className="font-mono text-[9px] text-[#7d8581]">{formatDate(i.createdAt)}</td><td>{i.status === 'pending' && <button className="text-[10px] font-semibold text-[#a85248] hover:underline" onClick={() => onRevoke(i)} data-testid={`button-revoke-invitation-${i.id}`}>Revoke</button>}</td></tr>)}</tbody></table></div>}
        <p className="px-5 py-4 border-t border-[#e8e4d9] text-xs text-[#737b7e]">No invitation email is sent. Share the sign-in page separately; recipients claim access after signing in with this verified email.</p>
      </section>
    </div>
    <div className="mt-5 px-5 py-4 rounded-xl border border-[#e3dfd4] bg-[#f1eee5] flex gap-3 text-xs text-[#6d7774]"><LockKeyhole size={15} className="shrink-0 text-[#326c5c]" />Access changes are recorded in the immutable activity timeline. System roles may have limited editable fields.</div>
  </div>;
}
function RecordModal({ resource, item, partners, error, busy, onClose, onSave }: { resource: ResourceKey; item?: any; partners: any[]; error: string; busy: boolean; onClose: () => void; onSave: (values: Record<string, any>) => void }) {
  const [values, setValues] = useState<Record<string, any>>(() => {
    const initial = { ...(item || {}) };
    ['dependencies', 'permissions', 'productIds'].forEach((key) => { if (Array.isArray(initial[key])) initial[key] = initial[key].join(', '); });
    if (resource === 'products' && !item) initial.status = 'registered';
    if (resource === 'modules' && !item) { initial.status = 'registered'; initial.dependencies = ''; initial.permissions = ''; initial.productIds = ''; }
    if ((resource === 'partners' || resource === 'customers') && !item) initial.status = 'active';
    if (resource === 'partners' && !item) initial.parentPartnerId = '';
    return initial;
  });
  const [parentSelectionError, setParentSelectionError] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (
      resource === 'partners' &&
      values.parentPartnerId &&
      !partners.some((partner) => partner.id === values.parentPartnerId)
    ) {
      setParentSelectionError('Choose a parent from the list, or clear this field for a top-level partner.');
      return;
    }
    setParentSelectionError('');
    onSave(values);
  };
  const title = item ? `Edit ${labels[resource]}` : `Add ${labels[resource]}`;
  return <div className="fixed inset-0 z-50 bg-[#192329]/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <form onSubmit={submit} className="w-full sm:max-w-[580px] max-h-[92dvh] overflow-y-auto bg-[#fffdf8] rounded-t-2xl sm:rounded-2xl border border-[#e3dfd4] shadow-xl rise">
      <div className="flex justify-between items-start px-6 py-5 border-b border-[#e8e4d9] sticky top-0 bg-[#fffdf8] z-10"><div><p className="eyebrow">Registry entry / {labels[resource]}</p><h2 className="font-display text-2xl mt-1">{title}</h2></div><button type="button" onClick={onClose} className="button-icon" aria-label="Close dialog" data-testid="button-close-dialog"><X size={16} /></button></div>
      {error && <p className="notice-error mx-6 mt-4" role="alert" data-testid="form-error">{error}</p>}
      <div className="grid sm:grid-cols-2 gap-x-4 gap-y-4 p-6">{fields[resource].map((field) => <label key={field.key} className={`${field.long ? 'sm:col-span-2' : ''} block`}><span className="label-text">{field.label}</span>{resource === 'partners' && field.key === 'parentPartnerId' ? <><select className="field-input" value={values.parentPartnerId || ''} onChange={(e) => { setValues({ ...values, parentPartnerId: e.target.value }); setParentSelectionError(''); }} data-testid={`input-${resource}-${field.key}`}><option value="">No parent — top-level partner</option>{partners.filter((partner) => partner.id !== item?.id).map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}</select><span className="mt-1 block text-[10px] text-[#737b7e]">Leave blank for a top-level partner. Select an existing partner to create a child partner.</span>{parentSelectionError && <span className="mt-1 block text-xs text-[#9c5147]" role="alert">{parentSelectionError}</span>}</> : field.options ? <select className="field-input" value={values[field.key] || field.options[0]} onChange={(e) => setValues({ ...values, [field.key]: e.target.value })} data-testid={`input-${resource}-${field.key}`}><option value="">Choose status</option>{field.options.map((o) => <option key={o} value={o}>{o}</option>)}</select> : field.long ? <textarea className="field-input min-h-24 resize-y" value={values[field.key] || ''} onChange={(e) => setValues({ ...values, [field.key]: e.target.value })} data-testid={`input-${resource}-${field.key}`} /> : <input required={['key', 'name', 'organizationName', 'email', 'roleKey'].includes(field.key) && !item} type={field.type || 'text'} className="field-input" value={values[field.key] || ''} onChange={(e) => setValues({ ...values, [field.key]: e.target.value })} data-testid={`input-${resource}-${field.key}`} />}</label>)}</div>
       <div className="px-6 py-4 border-t border-[#e8e4d9] flex justify-end gap-3 sticky bottom-0 bg-[#fffdf8]"><button type="button" onClick={onClose} className="button-secondary" data-testid="button-cancel-record">Cancel</button><button disabled={busy} type="submit" className="button-primary disabled:opacity-50" data-testid="button-save-record">{busy ? 'Saving…' : item ? 'Save changes' : resource === 'invitations' ? 'Create invitation' : 'Create record'} <Check size={15} /></button></div>
    </form>
  </div>;
}
function EmptyResource({ resource, onCreate }: { resource: string; onCreate: () => void }) {
  return <div className="text-center py-16 px-6"><div className="w-12 h-12 mx-auto rounded-2xl bg-[#e7eee7] text-[#326c5c] grid place-items-center"><Package size={19} /></div><h3 className="font-display text-xl mt-4">No {resource}s yet</h3><p className="text-xs text-[#737b7e] mt-2">Add the first record to start building a reliable registry.</p><button onClick={onCreate} className="button-secondary mt-5" data-testid={`button-create-first-${resource}`}><Plus size={14} /> Add {resource}</button></div>;
}
function EmptyInline({ text }: { text: string }) { return <p className="px-5 py-7 text-sm text-[#858c87]">{text}</p>; }
function StatusPill({ status }: { status: string }) {
  const good = ['registered', 'active', 'accepted'].includes(status);
  const gold = ['planned', 'pending', 'draft'].includes(status);
  return <span className={`pill capitalize ${good ? 'status-good' : gold ? 'status-gold' : 'status-neutral'}`}><span className="w-1.5 h-1.5 rounded-full bg-current" />{status}</span>;
}
function formatDate(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}
function isSuperAdminRole(role: { key?: string; name?: string }) {
  return [role.key, role.name].some((value) => value?.toLowerCase().replace(/[\s_-]/g, '') === 'superadmin');
}
