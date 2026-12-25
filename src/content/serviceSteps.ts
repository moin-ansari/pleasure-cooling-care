// "Our process" on each service page: what happens during the visit, in our own words.
// To add a photo to a step, save it in public/images/process/ and set `photo` to its path.
// The photos to make, with their file names, are listed in docs/process-photos.md.

export interface ServiceStep {
  title: string;
  text: string;
  photo?: string;
}

const REPAIR: ServiceStep[] = [
  { title: "Check and price", text: "The technician finds the fault and tells you the full cost." },
  { title: "You decide", text: "Work starts only when you say yes. If you are not sure, call us first." },
  { title: "Repair", text: "We fix the fault. New parts are fitted only if they are needed." },
  { title: "Test", text: "We run the appliance in front of you and clean the area." },
];

const GAS: ServiceStep[] = [
  { title: "Find the leak", text: "We check the gas pressure and look for where it is leaking." },
  { title: "Close the leak", text: "We repair the leak before any new gas goes in." },
  { title: "Fill the gas", text: "We clear the air from the pipes and fill the right gas." },
  { title: "Test", text: "We run the appliance, check the cooling and clean the area." },
];

const STEPS: Record<string, ServiceStep[]> = {
  "Gas leak fix & refill": GAS,
  "Fridge gas leak fix & refill": GAS,
  "Anti-rust deep clean AC service": [
    { title: "Check", text: "We run the AC and check its cooling before we start." },
    { title: "Cover the area", text: "We cover the wall and the things near the AC to keep them clean." },
    { title: "Deep clean and spray", text: "We wash the filters and coils, then add the anti-rust spray." },
    { title: "Test and clean up", text: "We check the cooling again and leave the area clean." },
  ],
  "AC Install": [
    { title: "Choose the place", text: "We check the wall, the power point and the way for the pipes with you." },
    { title: "Drill and fix", text: "We drill the wall and fix the AC firmly." },
    { title: "Connect", text: "We connect the wiring, and the pipes if your AC needs them." },
    { title: "Test and clean up", text: "We check the cooling, look for gas leaks and clean the area." },
  ],
  "AC Uninstall": [
    { title: "Save the gas", text: "For a split AC, we first lock the gas inside the outdoor unit." },
    { title: "Remove", text: "We disconnect the power and take the AC down safely." },
    { title: "Pack and clean up", text: "We pack the AC and leave the area clean." },
  ],
  "Washing Machine Deep Clean": [
    { title: "Check", text: "We run the machine and look for leaks or noise." },
    { title: "Open and clean", text: "We take out the filter and detergent box and wash them." },
    { title: "Clean the drum", text: "We remove the scale, old detergent and bad smell." },
    { title: "Test and clean up", text: "We wipe the outside, do a test run and clean the area." },
  ],
  "Washing Machine Install": [
    { title: "Check the space", text: "We check the tap, drain and power point." },
    { title: "Connect", text: "We connect the water and drain pipes and level the machine." },
    { title: "Test and show", text: "We do a test run, show you how to use it and clean the area." },
  ],
  "Geyser Descaling": [
    { title: "Open", text: "We switch off the power, drain the tank and check for leaks." },
    { title: "Clean the heating rod", text: "We remove the scale from the rod and check the thermostat." },
    { title: "Clean the tank", text: "We flush out the dirt inside and wipe the outside." },
    { title: "Fit and test", text: "We close the geyser, check heating and leaks, and clean the area." },
  ],
  "Geyser Install": [
    { title: "Check the place", text: "We check the wall, water points and power point." },
    { title: "Fix and connect", text: "We drill the wall, hang the geyser and connect the pipes and safety valve." },
    { title: "Test and clean up", text: "We fill the tank, check heating and leaks, and clean the area." },
  ],
  "Geyser Uninstall": [
    { title: "Switch off", text: "We close the power and water, then drain the tank." },
    { title: "Remove", text: "We take the geyser off the wall safely." },
    { title: "Close and clean up", text: "We close the water points and clean the area." },
  ],
};

// Any service without its own steps, such as one the owner adds later, follows the repair steps.
export const stepsFor = (serviceType: string): ServiceStep[] => STEPS[serviceType] ?? REPAIR;
