import type { ApplianceCategoryValue } from "@/constants/appliances";

// What we know about each appliance, in our own words. Pages show parts of it, and src/lib/knowledge.ts cuts it into
// pieces for the assistant that comes later. Competitor prices never belong here: see docs/market-reference.md.
// Prices and guarantee days are left out on purpose, as they live on each service in the database.

interface Problem {
  name: string;
  signs: string;
  causes: string[];
  // Safe things a customer can look at. Never anything that means opening the appliance.
  tryFirst: string[];
  // Set when the customer should stop using the appliance.
  danger?: string;
  fix: string;
}

interface ServiceInfo {
  summary: string;
  included: string[];
  notes: string[];
}

export interface ApplianceKnowledge {
  types: { name: string; about: string }[];
  problems: Problem[];
  services: Record<string, ServiceInfo>;
  parts: { name: string; job: string }[];
  care: string[];
  faqs: { question: string; answer: string }[];
}

const REPAIR_NOT_INCLUDED = ["Spare parts are charged separately, and only after you agree to the cost."];

export const APPLIANCE_KNOWLEDGE: Record<Exclude<ApplianceCategoryValue, "AC">, ApplianceKnowledge> = {
  REFRIGERATOR: {
    types: [
      { name: "Single Door", about: "One door with a small freezer box inside. Most are defrosted by pressing a button, so ice has to be cleared by hand." },
      {
        name: "Double Door",
        about: "A separate freezer with its own door. Most are frost-free: a fan moves the cold air and a heater melts the ice on its own.",
      },
      { name: "Side by Side", about: "Two tall doors, with the freezer on one side. Often has an ice or water dispenser and more electronic parts." },
    ],
    problems: [
      {
        name: "Not cooling at all",
        signs: "The light works but food is warm and the freezer is melting.",
        causes: ["Compressor not starting", "Faulty relay or overload protector", "Gas leak", "Faulty thermostat or control board"],
        tryFirst: ["Check that the temperature knob is not on zero or off.", "Leave space behind the fridge so heat can escape."],
        fix: "The technician tests the compressor, its starting parts, the thermostat and the gas pressure.",
      },
      {
        name: "Cooling is weak",
        signs: "The freezer is cold but the lower part is not, or water takes very long to cool.",
        causes: ["Ice blocking the air path", "Fan motor not running", "Door seal leaking cold air", "Low gas"],
        tryFirst: ["Do not pack food against the air openings.", "Let hot food cool down before putting it in.", "Check that the door closes fully."],
        fix: "The technician checks the fan, the defrost parts, the door seal and the gas.",
      },
      {
        name: "Too much cooling or frost",
        signs: "Vegetables freeze, or thick ice keeps coming back in the freezer.",
        causes: ["Thermostat stuck on", "Defrost heater, sensor or timer not working", "Warm air entering through the door"],
        tryFirst: ["Turn the temperature to a middle setting.", "Defrost the freezer. Never scrape ice with a knife, as it can pierce the gas pipe."],
        fix: "The technician tests the thermostat and the defrost parts, and replaces the faulty one.",
      },
      {
        name: "Water leaking",
        signs: "Water inside the fridge, under the vegetable box or on the floor.",
        causes: ["Blocked drain hole", "Cracked or full drain tray", "Ice melting in the air duct"],
        tryFirst: ["Empty the tray at the back, if your model has one you can reach.", "Keep the floor dry so nobody slips."],
        fix: "The technician clears the drain and the duct, and checks the tray.",
      },
      {
        name: "Strange noise",
        signs: "Loud humming, rattling or clicking again and again.",
        causes: ["Fridge not level", "Fan blade touching ice", "Compressor mounting loose", "Compressor trying to start and failing"],
        tryFirst: ["Check that it stands level and does not touch the wall.", "Move bottles that may be rattling."],
        fix: "The technician finds where the noise comes from, then levels, tightens or replaces the part.",
      },
      {
        name: "Door does not close properly",
        signs: "The door opens by itself, or a sheet of paper slips out easily when it is shut.",
        causes: ["Hard or torn rubber seal", "Weak magnet in the seal", "Bent hinge"],
        tryFirst: ["Wipe the rubber seal with a soft damp cloth.", "Check that no shelf or bottle pushes against the door."],
        fix: "The technician adjusts the door, or fits a new seal.",
      },
      {
        name: "No power",
        signs: "No light, no sound.",
        causes: ["Loose plug or bad socket", "Damaged power cord", "Faulty control board"],
        tryFirst: ["Try another appliance in the same socket.", "Check whether the stabiliser is on."],
        danger: "If you smell burning or the plug is hot, switch off at the wall and do not use the fridge until it is checked.",
        fix: "The technician tests the socket, the cord and the board.",
      },
    ],
    services: {
      "Refrigerator Repair": {
        summary: "A visit to find and fix a fault in a single door, double door or side by side refrigerator.",
        included: [
          "Check of cooling, gas, compressor, fan, thermostat and door seal",
          "Repair and parts cost told to you before any work starts",
          "Cooling checked again after the repair",
        ],
        notes: [...REPAIR_NOT_INCLUDED, "Gas refill is a separate service."],
      },
      "Fridge gas leak fix & refill": {
        summary: "Finding the leak, closing it and filling the correct gas for the fridge.",
        included: ["Leak found and closed before filling", "New gas of the type written on your fridge", "Cooling checked after filling"],
        notes: ["Not included: a new compressor, cooling coil or condenser, if the leak has damaged it."],
      },
    },
    parts: [
      { name: "Compressor", job: "The pump that moves the gas. It is the costliest part to replace." },
      { name: "Relay and overload protector", job: "Small parts that start the compressor and protect it from too much current." },
      { name: "Thermostat or sensor", job: "Tells the fridge when to start and stop cooling." },
      { name: "Defrost heater, timer and fuse", job: "Melt the ice in frost-free models." },
      { name: "Fan motor", job: "Moves cold air from the freezer to the fridge part." },
      { name: "Door seal", job: "The rubber edge with a magnet that keeps cold air in." },
      { name: "Control board", job: "The electronic board that runs the compressor and fans in newer models." },
    ],
    care: [
      "Keep a gap behind and beside the fridge for air.",
      "Clean the back coil and the floor under the fridge a few times a year, with the plug out.",
      "Wipe the door seal every month.",
      "Defrost a single door freezer before the ice gets thick.",
      "Do not switch the fridge off and on quickly. Wait about five minutes.",
    ],
    faqs: [
      {
        question: "Why is my freezer cold but the fridge part warm?",
        answer:
          "In a double door fridge this usually means cold air is not moving down, because of ice in the air path or a fan that has stopped. A technician can check both on the visit.",
      },
      {
        question: "Does low cooling always mean the gas is finished?",
        answer:
          "No. Gas does not get used up. It is low only when there is a leak. A bad fan, thermostat or door seal can also cause weak cooling, so the fault should be checked first.",
      },
      {
        question: "Should I empty the fridge before the visit?",
        answer:
          "Move food away from the part that has the problem, and keep milk and frozen food in a cool place. The technician may need to switch the fridge off for some time.",
      },
    ],
  },
  WASHING_MACHINE: {
    types: [
      { name: "Top Load", about: "Fully automatic, with the lid on top. The clothes sit in one drum that washes and spins." },
      { name: "Front Load", about: "Fully automatic, with a round door in front that locks during the wash. Uses less water and usually has a heater." },
      { name: "Semi-Automatic", about: "Two tubs side by side, one to wash and one to spin. You move the clothes and set the water yourself." },
    ],
    problems: [
      {
        name: "Not draining",
        signs: "Water stays in the drum after the wash.",
        causes: ["Blocked filter or drain pipe", "Drain pump or drain motor not working", "Coin or cloth stuck in the outlet"],
        tryFirst: ["Check that the drain pipe is not bent or lifted too high.", "Clean the filter if your manual shows how, with the plug out."],
        fix: "The technician clears the blockage and tests the pump or drain motor.",
      },
      {
        name: "Not spinning",
        signs: "Clothes come out dripping wet.",
        causes: ["Water not draining first", "Loose or broken belt", "Worn clutch", "Lid switch or door lock fault", "Too many clothes on one side"],
        tryFirst: ["Spread the clothes evenly and take some out.", "Close the lid or door firmly and start the spin again."],
        fix: "The technician checks the drain, belt, clutch, motor and lid switch.",
      },
      {
        name: "Water leaking",
        signs: "Water on the floor during or after the wash.",
        causes: ["Loose inlet pipe", "Torn door rubber in a front load", "Damaged drain hose or tub seal", "Too much detergent foam"],
        tryFirst: ["Close the tap and tighten the inlet pipe by hand.", "Use less detergent."],
        danger: "Do not touch the plug or the machine with wet feet. Switch off at the wall first.",
        fix: "The technician finds where the water comes from and replaces the pipe, rubber or seal.",
      },
      {
        name: "Loud noise or shaking",
        signs: "Banging while spinning, or the machine moves on the floor.",
        causes: ["Machine not level", "Coin or button in the drum", "Worn shockers or balancing rods", "Worn bearings"],
        tryFirst: ["Check that all feet touch the floor.", "Empty the pockets, and wash heavy items together with others."],
        fix: "The technician levels the machine and checks the shockers, rods and bearings.",
      },
      {
        name: "Not filling with water",
        signs: "The machine starts but no water comes, or it fills very slowly.",
        causes: ["Tap closed or low water pressure", "Blocked inlet filter", "Faulty inlet valve", "Pressure sensor fault"],
        tryFirst: ["Open the tap fully and check that the pipe is not bent.", "See whether water comes well from another tap."],
        fix: "The technician cleans the inlet filter and tests the valve and the sensor.",
      },
      {
        name: "Not starting or showing an error",
        signs: "No lights, or a code on the display.",
        causes: ["No power at the socket", "Door or lid not locked", "Control board fault", "A sensor reporting a problem"],
        tryFirst: ["Note the error code, as it helps the technician.", "Switch off at the wall for five minutes and try again."],
        fix: "The technician reads the code and tests the board, the lock and the wiring.",
      },
      {
        name: "Door stuck",
        signs: "The front door does not open after the wash.",
        causes: ["Water still inside", "Faulty door lock", "Machine stopped in the middle of a cycle"],
        tryFirst: ["Wait a few minutes, as the lock opens late.", "Run a drain or spin cycle.", "Do not pull the door by force."],
        fix: "The technician drains the water and opens or replaces the lock.",
      },
      {
        name: "Bad smell or clothes not clean",
        signs: "A damp smell, or white and grey marks on clothes.",
        causes: ["Old detergent and dirt behind the drum", "Hard water scale", "Door kept shut when not in use"],
        tryFirst: ["Leave the door or lid open after each wash.", "Run an empty hot cycle, if your machine has one."],
        fix: "A deep clean removes the build-up that a normal wash cannot reach.",
      },
    ],
    services: {
      "Washing Machine Repair": {
        summary: "A visit to find and fix a fault in a top load, front load or semi-automatic machine.",
        included: [
          "Check of motor, belt, drain, water inlet, wiring and control board",
          "Repair and parts cost told to you before any work starts",
          "A test run after the repair",
        ],
        notes: [...REPAIR_NOT_INCLUDED, "Deep cleaning is a separate service."],
      },
      "Washing Machine Deep Clean": {
        summary: "Cleaning of the drum and the parts a normal wash does not reach.",
        included: ["Drum, tub, detergent box and filter cleaned", "Hard water scale and old detergent removed", "Outside wiped, then a test run"],
        notes: ["Not included: repairs or new parts. If something is worn, you are told the cost first."],
      },
      "Washing Machine Install": {
        summary: "Setting up a new or moved washing machine.",
        included: ["Water inlet and drain pipe connected", "Machine levelled so that it does not shake", "A test run, and how to use it explained"],
        notes: ["Not included: a tap adapter, longer pipe or stand, if you need one.", "Not included: new plumbing or electrical points."],
      },
    },
    parts: [
      { name: "Drain pump or drain motor", job: "Empties the water." },
      { name: "Belt", job: "Connects the motor to the drum." },
      { name: "Clutch", job: "Switches a top load machine between washing and spinning." },
      { name: "Shockers or balancing rods", job: "Hold the drum steady while it spins." },
      { name: "Inlet valve", job: "Lets water in and stops it at the right level." },
      { name: "Door rubber", job: "Seals the door of a front load machine." },
      { name: "Drum bearing and oil seal", job: "Let the drum turn smoothly and keep water away from the bearing." },
      { name: "Control board", job: "Runs the wash programme." },
    ],
    care: [
      "Do not overload. Clothes need space to turn.",
      "Use the amount of detergent written on the pack, and the right type for your machine.",
      "Clean the lint filter and the detergent box every two weeks.",
      "Leave the door or lid open after washing.",
      "With hard water, remove the scale every few months.",
    ],
    faqs: [
      {
        question: "Why does my washing machine shake so much?",
        answer:
          "Most often it is not level, or the clothes are on one side. If it still shakes with a small, even load, the shockers or balancing rods may be worn.",
      },
      {
        question: "How often does a washing machine need a deep clean?",
        answer: "About once or twice a year is enough for most homes. Homes with hard water, or machines that smell, may need it more often.",
      },
      {
        question: "What should I keep ready for the technician?",
        answer: "Take the clothes out, keep the tap and socket easy to reach, and note any error code you saw on the display.",
      },
    ],
  },
  GEYSER: {
    types: [
      { name: "Electric", about: "Heats water with an electric rod. Sold in storage and instant models." },
      { name: "Storage", about: "Keeps a tank of hot water ready, usually 10 to 25 litres at home, and more for big families." },
      { name: "Instant", about: "A small unit of a few litres that heats water while you use it. Good for a kitchen." },
      { name: "Gas", about: "Burns gas to heat water. It must be fitted in a place with fresh air, never in a closed bathroom." },
    ],
    problems: [
      {
        name: "Water not getting hot",
        signs: "The light is on but the water stays cold, or takes much longer than before.",
        causes: ["Heating rod burnt or covered in scale", "Faulty thermostat", "Loose wiring", "Geyser too small for the use"],
        tryFirst: ["Check that the temperature is not set to low.", "Check the MCB. If it trips again, leave it off."],
        fix: "The technician tests the rod and the thermostat, and replaces the faulty part.",
      },
      {
        name: "Shock from the tap or geyser",
        signs: "A tingle or shock when you touch the tap, the water or the geyser body.",
        causes: ["Cracked heating rod", "Missing or broken earthing", "Damaged wire"],
        tryFirst: [],
        danger: "Switch off the geyser at the MCB now and do not use hot water or touch the geyser until a technician has checked it.",
        fix: "The technician tests the rod, the wiring and the earthing. The geyser stays off until it is safe.",
      },
      {
        name: "Power trips when the geyser is on",
        signs: "The MCB goes down as soon as it is switched on, or after a few minutes.",
        causes: ["Short circuit in the heating rod", "Water on the wiring", "Weak MCB or old wiring"],
        tryFirst: ["Leave the geyser off. Do not keep switching the MCB on again."],
        danger: "Repeated tripping means an electrical fault. Keep it off until it is checked.",
        fix: "The technician tests the rod and wiring, and tells you if the socket or MCB needs an electrician.",
      },
      {
        name: "Water leaking",
        signs: "Drops from the bottom, the pipes or the safety valve.",
        causes: ["Loose or old pipe", "Worn rubber gasket", "Safety valve letting out pressure", "Rusted tank"],
        tryFirst: ["Switch the geyser off and close its water inlet."],
        danger: "Water near the wiring can cause a shock. Do not use the geyser until it is checked.",
        fix: "The technician changes the pipe, gasket or valve. If the tank itself is rusted through, a new geyser is often the better choice.",
      },
      {
        name: "Low hot water flow",
        signs: "Cold water comes well but hot water is slow.",
        causes: ["Scale in the pipe or tank", "Half closed inlet valve", "Blocked tap or shower"],
        tryFirst: ["Open the inlet valve fully.", "Clean the shower head or tap filter."],
        fix: "The technician cleans the outlet and removes the scale.",
      },
      {
        name: "Noise while heating",
        signs: "Crackling or boiling sounds.",
        causes: ["Scale on the heating rod", "Thermostat set too high"],
        tryFirst: ["Set the temperature to about 50 to 60 degrees."],
        fix: "Descaling usually removes the noise.",
      },
      {
        name: "Rusty or smelly water",
        signs: "Brown water, or a bad smell only from the hot tap.",
        causes: ["Dirt and scale in the tank", "Tank starting to rust", "Used-up anode rod, the part that protects the tank"],
        tryFirst: ["Let the hot tap run for a minute if the geyser was not used for long."],
        fix: "The technician cleans the tank, and checks the anode rod and the tank for rust.",
      },
    ],
    services: {
      "Geyser Repair": {
        summary: "A visit to find and fix a fault in a geyser.",
        included: [
          "Check of heating rod, thermostat, wiring, valves and pipes",
          "Repair and parts cost told to you before any work starts",
          "Heating and leak check after the repair",
        ],
        notes: [...REPAIR_NOT_INCLUDED, "Not included: new electrical points, MCB or plumbing lines."],
      },
      "Geyser Descaling": {
        summary: "Cleaning the tank and heating rod, so that water heats faster.",
        included: ["Tank drained and scale removed", "Heating rod and thermostat cleaned and checked", "Outside wiped, then a leak and heating check"],
        notes: ["Not included: a new rod, gasket or other parts, if they are worn."],
      },
      "Geyser Install": {
        summary: "Fitting a new or moved geyser on the wall.",
        included: ["Drilling and fixing on a strong wall", "Inlet and outlet pipes connected", "Safety valve, leak and heating check"],
        notes: ["Not included: connection pipes, bolts or valves that did not come with the geyser.", "Not included: new electrical or plumbing points."],
      },
      "Geyser Uninstall": {
        summary: "Taking a geyser down safely.",
        included: ["Power and water closed first", "Tank drained and geyser taken off the wall", "Water points closed so that they do not leak"],
        notes: ["Not included: packing material, transport and wall repair."],
      },
    },
    parts: [
      { name: "Heating rod", job: "Heats the water. Hard water covers it with scale over time." },
      { name: "Thermostat", job: "Stops the heating at the set temperature." },
      { name: "Safety thermostat", job: "Cuts the power if the water gets too hot." },
      { name: "Safety valve", job: "Lets out water when the pressure is too high. It must never be blocked." },
      { name: "Gasket", job: "The rubber ring that keeps the tank watertight." },
      { name: "Anode rod", job: "Rusts in place of the tank, so the tank lasts longer." },
    ],
    care: [
      "Get the tank descaled about once a year, or more often with hard water.",
      "Keep the temperature at about 50 to 60 degrees.",
      "Switch the geyser off before bathing, and when nobody is home.",
      "Never switch on an empty geyser. Run the hot tap first until water comes.",
      "Have the earthing checked when a geyser is fitted.",
    ],
    faqs: [
      {
        question: "I felt a small shock from the hot tap. Is it serious?",
        answer:
          "Yes. Switch the geyser off at the MCB and stop using it at once. The heating rod or the earthing may have failed. Book a visit and keep it off until it is checked.",
      },
      {
        question: "How often should a geyser be descaled?",
        answer: "About once a year suits most homes. With hard water, or if heating becomes slow or noisy, get it done sooner.",
      },
      {
        question: "Which geyser size do I need?",
        answer:
          "As a rough guide, up to 10 litres suits a kitchen or quick wash, about 15 litres suits one bucket bath, and 25 litres suits a shower or a family.",
      },
    ],
  },
};

export const knowledgeFor = (category: ApplianceCategoryValue): ApplianceKnowledge | null => (category === "AC" ? null : APPLIANCE_KNOWLEDGE[category]);
