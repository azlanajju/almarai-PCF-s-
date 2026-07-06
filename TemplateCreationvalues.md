# Template Creation PCF — Input Values Reference

Reference for **all input properties** on the four Template Creation PCF controls. Use in **edit mode** to pre-load an existing template, or leave blank for **create mode**.

> **Note:** Examples below use `//` comments for documentation. When binding in Power Apps or the test harness, pass **valid JSON only** (no comments).

| Type | Control | Project folder |
|------|---------|----------------|
| 1 | `ALMTemplateCreationPCFType1V3` | `TemplateCreationPCF_Type1` |
| 2 | `ALMTemplateCreationPCFType2V3` | `TemplateCreationPCF_Type2` |
| 3 | `ALMTemplateCreationPCFType3V3` | `TemplateCreationPCF_Type3` |
| 4 | `ALMTemplateCreationPCFType4V3` | `TemplateCreationPCF_Type4` |

---

## Input properties at a glance

| Property | Type 1 | Type 2 | Type 3 | Type 4 |
|----------|:------:|:------:|:------:|:------:|
| `templatesJson` | ✓ | ✓ | ✓ | ✓ |
| `sectionsJson` | ✓ | ✓ | ✓ | ✓ |
| `fieldmapsJson` | ✓ | — | — | — |
| `fieldMapsJson` | — | — | ✓ | ✓ |
| `cellsJson` | — | ✓ | — | — |
| `pagesJson` | — | — | — | ✓ |
| `valuesJson` | — | — | — | ✓ |
| `masterItemsJson` | ✓ | — | ✓ | ✓ |
| `masterInput` | — | ✓ | — | — |
| `fontSize` | ✓ | ✓ | ✓ | ✓ |
| `headerFieldsJson` | ✓ | ✓ | ✓ | ✓ |
| `footerFieldsJson` | ✓ | ✓ | ✓ | ✓ |

---

# Type 1 — Vertical form template

**Control:** `ALMTemplateCreationPCFType1V3`  
**Pairs with form:** `ALMLogSheetFormPCFType1V4`  
**Example files:** `TemplateCreationPCF_Type1/examples/`, `example_templates.json` (root)

---

## `templatesJson`

Template metadata. Array with one object.

```jsonc
[
  {
    "lstemplateid": "template-001",           // Unique template ID (GUID or string)
    "lstemplatename": "Daily Production Log", // Display name shown on forms
    "instructions": "Fill out all required fields daily." // Optional user instructions
  }
]
```

---

## `sectionsJson`

Hierarchical sections. Use `parentsectionid: null` for top-level sections.

```jsonc
[
  {
    "sectionid": "section-001",              // Unique section ID
    "sectionname": "Production Details",   // Section heading in UI
    "templateid": "template-001",          // Must match lstemplateid in templatesJson
    "parentsectionid": null,               // null = root section; else parent sectionid
    "sortorder": 1                         // Display order among siblings
  },
  {
    "sectionid": "section-002",
    "sectionname": "Quality Check",
    "templateid": "template-001",
    "parentsectionid": "section-001",      // Nested under Production Details
    "sortorder": 1
  }
]
```

---

## `fieldmapsJson`

One row per field per section. Defines form inputs for Type 1.

```jsonc
[
  {
    "fieldid": "field-001",                  // Unique field ID
    "sectionid": "section-001",              // Section this field belongs to
    "fieldlabel": "Production Date",         // Label shown on form
    "fieldtype": "date",                     // text | multilinetext | number | date | time | yesno | dropdown | checkbox | attachment | master
    "options": null,                         // For dropdown: "Option1,Option2,Option3"
    "hinttexts": "Select the production date", // Placeholder / hint text
    "unit": null,                            // e.g. "kg", "°C" for number fields
    "minvalue": null,                        // String or number for validation
    "maxvalue": null,
    "isrequired": true,
    "sortorder": 1
  },
  {
    "fieldid": "field-002",
    "sectionid": "section-001",
    "fieldlabel": "Shift",
    "fieldtype": "dropdown",
    "options": "Morning,Afternoon,Night",  // Comma-separated dropdown options
    "hinttexts": "Select the shift",
    "unit": null,
    "minvalue": null,
    "maxvalue": null,
    "isrequired": true,
    "sortorder": 2
  }
]
```

---

## `masterItemsJson`

Plain text (not JSON). Comma-separated master data categories used by `master` field types and header/footer Master fields.

```
person,departments,locations
```

---

## `fontSize`

Whole number. UI font size in pixels. Leave blank for default **10**.

```
10
```

---

## `headerFieldsJson`

Schema for Form Header PCF. Object keyed by field name.

```jsonc
{
  "productionDate": {
    "type": "Date",                          // Text | Dropdown | Date | Boolean | Master | Number | Time
    "data": null                               // Default value; null for empty
  },
  "shift": {
    "type": "Dropdown",
    "data": ["Morning", "Afternoon", "Night"] // Options array for Dropdown
  },
  "department": {
    "type": "Text",
    "data": ""
  },
  "isApproved": {
    "type": "Boolean",
    "data": false
  }
}
```

---

## `footerFieldsJson`

Same structure as `headerFieldsJson`. Used by Form Footer PCF.

```jsonc
{
  "keyFindings": {
    "type": "Text",
    "data": ""
  },
  "effectiveness": {
    "type": "Dropdown",
    "data": ["Effective", "Partially Effective", "Not Effective", "Pending Review"]
  },
  "reviewDate": {
    "type": "Date",
    "data": null
  },
  "isCompleted": {
    "type": "Boolean",
    "data": false
  }
}
```

---

# Type 2 — Row × column matrix template

**Control:** `ALMTemplateCreationPCFType2V3`  
**Pairs with form:** `ALMLogSheetFormPCFType2V4`  
**Example files:** `TemplateCreationPCF_Type2/examples/`, `README_EXAMPLES.md`

---

## `templatesJson`

Single template object (object, not array). Includes Type 2-specific fields.

```jsonc
{
  "lstemplateid": "550e8400-e29b-41d4-a716-446655440000", // Unique template ID
  "lstemplatename": "Quality Control Checklist",          // Display name
  "revisionnumber": "2.1",                                // Template revision
  "instructions": "Fill out all required fields accurately.",
  "headercontent": "Quality Control Department - Daily Inspection Report", // Static header text on form
  "footercontent": "This report must be reviewed and approved by the Quality Manager",
  "templatetype": "Type2"                                 // Must be "Type2"
}
```

---

## `sectionsJson`

Same section shape as Type 1. `templateid` must match `lstemplateid`.

```jsonc
[
  {
    "sectionid": "section-001",
    "sectionname": "Basic Information",
    "templateid": "550e8400-e29b-41d4-a716-446655440000",
    "parentsectionid": null,
    "sortorder": 1
  },
  {
    "sectionid": "section-002",
    "sectionname": "Inspection Details",
    "templateid": "550e8400-e29b-41d4-a716-446655440000",
    "parentsectionid": null,
    "sortorder": 2
  }
]
```

---

## `cellsJson`

Row and column cell definitions. **Type 2 uses cells, not fieldmaps.**

```jsonc
[
  {
    "cellid": "cell-001",
    "celltype": "row",                       // "row" = checklist question (left column)
    "cellname": "Product Name",              // Row label text
    "sectionid": "section-001",
    "sortorder": 1,
    "cellfieldtype": "text",                 // Required on row cells at form runtime
    "options": null,
    "hinttexts": "Enter the product name or code",
    "unit": null,
    "minvalue": null,
    "maxvalue": null,
    "isrequired": true
  },
  {
    "cellid": "cell-004",
    "celltype": "column",                    // "column" = input type for each grid column
    "cellname": "Temperature",               // Column header label
    "sectionid": "section-002",
    "sortorder": 1,
    "cellfieldtype": "number",               // text | number | date | yesno | dropdown | master | etc.
    "options": null,
    "hinttexts": "Enter temperature in Celsius",
    "unit": "°C",
    "minvalue": "-50",
    "maxvalue": "150",
    "isrequired": true
  },
  {
    "cellid": "cell-010",
    "celltype": "column",
    "cellname": "Compliance",
    "sectionid": "section-002",
    "sortorder": 2,
    "cellfieldtype": "dropdown",
    "options": "Pass,Fail,Pending Review",   // Comma-separated for dropdown/choice
    "hinttexts": null,
    "unit": null,
    "minvalue": null,
    "maxvalue": null,
    "isrequired": true
  }
]
```

**Weekly checklist pattern:** Column cells named by day (Sun–Sat); row cells as checklist items.

---

## `masterInput`

Plain text (not JSON). **Note: Type 2 uses `masterInput`, not `masterItemsJson`.**

```
location,department,status
```

---

## `fontSize`

Whole number. Default **10** if blank.

```
10
```

---

## `headerFieldsJson`

Same format as Type 1. See Type 1 `headerFieldsJson` example above.

---

## `footerFieldsJson`

Same format as Type 1. See Type 1 `footerFieldsJson` example above.

---

# Type 3 — Hourly / time-column template

**Control:** `ALMTemplateCreationPCFType3V3`  
**Pairs with form:** `ALMLogSheetFormPCFType3V4`  
**Example files:** `TemplateCreationPCF_Type3/examples/`, `README_EXAMPLES.md`

> Time **columns** are added at form runtime, not in template creation. Template creation only defines sections and field maps.

---

## `templatesJson`

Single template object.

```jsonc
{
  "templateid": "template-001",                           // Unique template ID
  "templatename": "Hourly & 4-Hour Checklist",            // Display name
  "description": "Template for hourly and 4-hour interval data collection",
  "templatetype": "Type3"                                 // Must be "Type3"
}
```

---

## `sectionsJson`

Hierarchical sections (e.g. parent groups "Hourly", "Every 4 Hours").

```jsonc
[
  {
    "sectionid": "section-hourly",
    "sectionname": "Hourly",
    "templateid": "template-001",
    "parentsectionid": null,
    "sortorder": 1
  },
  {
    "sectionid": "section-product-details-hourly",
    "sectionname": "Product Details",
    "templateid": "template-001",
    "parentsectionid": "section-hourly",                 // Child of Hourly group
    "sortorder": 1
  },
  {
    "sectionid": "section-4hours",
    "sectionname": "Every 4 Hours",
    "templateid": "template-001",
    "parentsectionid": null,
    "sortorder": 2
  }
]
```

---

## `fieldMapsJson`

Field maps with **embedded** field properties. Property name uses camelCase **`fieldMapsJson`** (capital M).

```jsonc
[
  {
    "sectionfieldmapid": "map-001",          // Unique map row ID
    "sectionid": "section-product-details-hourly",
    "fieldid": "field-product-name",         // Field identifier (may repeat across sections)
    "sortorder": 1,
    "fieldlabel": "Product Name",            // Embedded: label on form
    "fieldtype": "text",                     // Embedded: field type
    "options": null,                         // For dropdown/choice: comma-separated
    "placeholders": "Enter product name",    // Hint text (key is "placeholders" in Type 3)
    "unit": null,
    "minvalue": null,
    "maxvalue": null,
    "isrequired": true
  },
  {
    "sectionfieldmapid": "map-002",
    "sectionid": "section-product-details-hourly",
    "fieldid": "field-product-temperature",
    "sortorder": 2,
    "fieldlabel": "Temperature",
    "fieldtype": "number",
    "options": null,
    "placeholders": "Enter temperature",
    "unit": "°C",
    "minvalue": "0",
    "maxvalue": "100",
    "isrequired": true
  }
]
```

**Supported fieldtype values:** `text`, `textinput`, `multilinetext`, `textarea`, `number`, `continuous`, `date`, `time`, `yesno`, `choice`, `dropdown`, `checkbox`, `attachment`, `file`, `master`

---

## `masterItemsJson`

Plain text. Comma-separated master categories.

```
person,departments,locations
```

---

## `fontSize`

Whole number. Default **10** if blank.

```
10
```

---

## `headerFieldsJson`

Same format as Type 1. See Type 1 `headerFieldsJson` example above.

---

## `footerFieldsJson`

Same format as Type 1. See Type 1 `footerFieldsJson` example above.

---

# Type 4 — Multi-page survey template

**Control:** `ALMTemplateCreationPCFType4V3`  
**Pairs with form:** `ALMLogSheetFormPCFType4V4`  
**Example files:** `TemplateCreationPCF_Type4/examples/`

---

## `templatesJson`

Template metadata. Array with one object (uses `templateid`, not `lstemplateid`).

```jsonc
[
  {
    "templateid": "template-001",           // Unique template ID
    "templatename": "Employee Satisfaction Questionnaire",
    "instructions": "Please complete all pages. All responses are confidential."
  }
]
```

---

## `pagesJson`

Ordered wizard pages. **Type 4 only.**

```jsonc
[
  {
    "pageid": "page-001",                    // Unique page ID
    "pagename": "Page 1: Personal Information", // Shown in form page dropdown
    "templateid": "template-001",            // Must match templateid
    "sortorder": 1
  },
  {
    "pageid": "page-002",
    "pagename": "Page 2: Work Environment",
    "templateid": "template-001",
    "sortorder": 2
  },
  {
    "pageid": "page-003",
    "pagename": "Page 3: Feedback & Suggestions",
    "templateid": "template-001",
    "sortorder": 3
  }
]
```

---

## `sectionsJson`

Sections assigned to a page via `pageid`. May nest with `parentsectionid`.

```jsonc
[
  {
    "sectionid": "section-001",
    "sectionname": "Personal Information",
    "templateid": "template-001",
    "pageid": "page-001",                    // Page this section belongs to
    "parentsectionid": null,
    "sortorder": 1
  },
  {
    "sectionid": "section-002",
    "sectionname": "Department & Role",
    "templateid": "template-001",
    "pageid": "page-001",
    "parentsectionid": null,
    "sortorder": 2
  },
  {
    "sectionid": "section-003",
    "sectionname": "Work Location",
    "templateid": "template-001",
    "pageid": "page-001",
    "parentsectionid": "section-002",        // Nested under Department & Role
    "sortorder": 1
  }
]
```

---

## `fieldMapsJson`

Fields per section. Narrower type set than Type 1/3.

```jsonc
[
  {
    "fieldid": "field-001",
    "sectionid": "section-001",
    "fieldlabel": "Full Name",
    "fieldtype": "text",                     // text | number | dropdown | selections | checkbox | date | time
    "hinttexts": "Enter your full name",
    "isrequired": true,
    "sortorder": 1
  },
  {
    "fieldid": "field-010",
    "sectionid": "section-005",
    "fieldlabel": "Overall Satisfaction",
    "fieldtype": "selections",               // Multi-option field (Type 4 specific)
    "options": "Very Satisfied,Satisfied,Neutral,Dissatisfied,Very Dissatisfied",
    "hinttexts": "Select all that apply",
    "isrequired": true,
    "sortorder": 1
  },
  {
    "fieldid": "field-011",
    "sectionid": "section-005",
    "fieldlabel": "Preferred Contact Method",
    "fieldtype": "dropdown",
    "options": "Email,Phone,In Person",
    "hinttexts": null,
    "isrequired": false,
    "sortorder": 2
  }
]
```

---

## `valuesJson`

Optional. Existing values scaffold for edit/preview. Control also **generates** `valuesOutput` on save.

```jsonc
{
  "entryid": "",                             // Empty for new template scaffold
  "templatename": "Employee Satisfaction Questionnaire",
  "submittedat": "",
  "submittedby": "",
  "remarks": "",
  "values": [
    {
      "sectionname": "Personal Information",
      "fieldlabel": "Full Name",
      "value": null                          // null = empty placeholder
    },
    {
      "sectionname": "Personal Information",
      "fieldlabel": "Full Name - Note",      // Auto-generated companion rows
      "value": null
    },
    {
      "sectionname": "Personal Information",
      "fieldlabel": "Full Name - Attachment",
      "value": null
    }
  ]
}
```

---

## `masterItemsJson`

Plain text. Comma-separated master categories for Master-type fields.

```
location,department,status
```

---

## `fontSize`

Whole number. Default **10** if blank.

```
10
```

---

## `headerFieldsJson`

Same format as Type 1. See Type 1 `headerFieldsJson` example above.

---

## `footerFieldsJson`

Same format as Type 1. See Type 1 `footerFieldsJson` example above.

---

## Related documentation

| Document | Path |
|----------|------|
| Template Creation Type 1 | `TemplateCreationPCF_Type1/PCF_TEMPLATE_CREATION_TYPE1_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 2 | `TemplateCreationPCF_Type2/PCF_TEMPLATE_CREATION_TYPE2_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 3 | `TemplateCreationPCF_Type3/PCF_TEMPLATE_CREATION_TYPE3_TECHNICAL_DOCUMENTATION.md` |
| Template Creation Type 4 | `TemplateCreationPCF_Type4/PCF_TEMPLATE_CREATION_TYPE4_TECHNICAL_DOCUMENTATION.md` |
