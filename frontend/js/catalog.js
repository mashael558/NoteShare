// Majors and the courses in each one. Used by the browse filters and the upload form.
// Edit this list to match the courses the team wants to support.

const majors = Object.freeze({
  "Computer Science": [
    "Data Structures", "Database Systems", "Operating Systems",
    "Web Application Development", "Artificial Intelligence", "Compiler Construction"
  ],
  "Information Systems": [
    "Systems Analysis and Design", "Enterprise Systems", "Business Process Management",
    "Information Security Management"
  ],
  "Information Technology": [
    "Computer Networks", "Cloud Computing", "Human-Computer Interaction", "Network Security"
  ]
});

export class Catalog {
  static majors() {
    return Object.keys(majors);
  }

  // Courses for one major, or every course when no major is chosen.
  static courses(major = "") {
    if (major) return [...(majors[major] ?? [])];
    return [...new Set(Object.values(majors).flat())].sort((a, b) => a.localeCompare(b));
  }

  static hasMajor(major) {
    return Object.hasOwn(majors, major);
  }

  static hasCourse(major, course) {
    return Catalog.courses(major).includes(course);
  }
}

// Replaces a <select>'s options, keeping the first placeholder option.
// Keeps the current value when it is still in the list.
export function fillSelect(select, values, keepValue = select.value) {
  const placeholder = select.options[0];
  const options = values.map((value) => new Option(value, value));
  select.replaceChildren(placeholder, ...options);
  select.value = values.includes(keepValue) ? keepValue : "";
}
