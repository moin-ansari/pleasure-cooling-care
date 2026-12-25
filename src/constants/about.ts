// The owner's background, shown on /about. Please check the wording and dates before launch.
export const BACKGROUND = [
    { company: "Urban Company", period: "2020 - 2026", work: "Installed, repaired and maintained air conditioners." },
    { company: "Voltas Service Center", period: "2018 - 2020", work: "Installed, repaired and maintained air conditioners." },
] as const;

// Told to us by the owner on 23 December 2026, about the four technicians and the admin. This is their record from before
// this business: never add it to the ratings and job counts on the site, which come only from our own bookings.
export const TEAM = {
    short: "5 years of experience and 200+ jobs completed by each technician",
    full: "Our four technicians and our admin all worked with Urban Company before. Each of them has 5 years of experience, has completed more than 200 jobs, and kept a rating of 4.8 or higher there every year.",
    independent: "Pleasure Cooling Care is an independent business and is not connected with Urban Company.",
} as const;
