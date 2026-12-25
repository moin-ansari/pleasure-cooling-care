// Hidden until the reward is decided. Turn on to bring back the home banner, the footer link and the /refer page, and move
// "/refer" from REDIRECTS to SCREENS in tests/browser/screens.spec.ts.
export const REFER_ENABLED: boolean = false;

export const BUSINESS = {
    name: "Pleasure Cooling Care",
    phone: "6395197294",
    whatsapp: "6395197294",
    email: "moinansari6395@gmail.com",
    address: {
        locality: "Bareilly",
        region: "Uttar Pradesh",
        postalCode: "262407",
        country: "IN",
    },
    // Left empty until the owner has real links. The footer only shows an icon for a social that is set.
    socials: {
        instagram: "",
        facebook: "",
        youtube: "",
    },
} as const;
