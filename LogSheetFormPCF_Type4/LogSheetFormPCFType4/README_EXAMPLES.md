# Type4 PCF Component - Example JSON Input Files

This directory contains example JSON input files for the ALM_LogSheetFormPCFType4V1 component. The examples demonstrate a **Questionnaire-style form** with full-width fields.

## File Structure

1. **example_templates.json** - Template definition (Employee Satisfaction Questionnaire)
2. **example_pages.json** - Pages definition (NEW in Type4)
3. **example_sections.json** - Sections definition (includes pageId)
4. **example_fieldMaps.json** - Field mappings to sections (Questionnaire questions)
5. **example_values.json** - Sample questionnaire responses

## JSON Structure

### Templates JSON
```json
{
  "lstemplateid": "template-001",
  "lstemplatename": "Employee Satisfaction Questionnaire",
  "revisionnumber": "1.0",
  "instructions": "Please complete this questionnaire to help us understand your experience and satisfaction. All responses are confidential.",
  "templatetype": "Type4"
}
```

### Pages JSON
```json
[
  {
    "pageid": "page-001",
    "pagename": "Page 1: Personal Information",
    "templateid": "template-001",
    "sortorder": 1
  },
  {
    "pageid": "page-002",
    "pagename": "Page 2: Work Environment",
    "templateid": "template-001",
    "sortorder": 2
  }
]
```

**Key Fields:**
- `pageid`: Unique identifier for the page
- `pagename`: Display name of the page (shown in dropdown)
- `templateid`: Reference to the template
- `sortorder`: Order in which pages appear

### Sections JSON
```json
[
  {
    "sectionid": "section-001",
    "sectionname": "Personal Information",
    "templateid": "template-001",
    "pageid": "page-001",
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
  }
]
```

**Key Fields:**
- `sectionid`: Unique identifier for the section
- `sectionname`: Display name of the section
- `templateid`: Reference to the template
- `pageid`: **NEW** - Reference to the page this section belongs to
- `parentsectionid`: Reference to parent section (null for root sections, enables multi-level hierarchy)
- `sortorder`: Order within the page/parent section

### Field Maps JSON
```json
[
  {
    "fieldid": "field-001",
    "sectionid": "section-001",
    "fieldlabel": "Full Name",
    "fieldtype": "text",
    "hinttexts": "Enter your full name",
    "isrequired": true,
    "sortorder": 1
  },
  {
    "fieldid": "field-010",
    "sectionid": "section-005",
    "fieldlabel": "How would you rate your overall work environment?",
    "fieldtype": "choice",
    "options": "Excellent,Good,Fair,Poor,Very Poor",
    "hinttexts": "Please rate your work environment",
    "isrequired": true,
    "sortorder": 1
  }
]
```

**Key Fields:**
- `fieldid`: Unique identifier for the field
- `sectionid`: Reference to the section this field belongs to
- `fieldlabel`: Display label for the field
- `fieldtype`: Type of field (text, number, date, time, choice, yesno, checkbox, multilinetext, continuous, master, attachment, file)
- `options`: Comma-separated options for choice/dropdown fields
- `hinttexts`: Placeholder/hint text
- `unit`: Unit of measurement (e.g., "°C", "%")
- `minvalue`: Minimum value (for number/continuous fields)
- `maxvalue`: Maximum value (for number/continuous fields)
- `isrequired`: Boolean indicating if field is required
- `sortorder`: Order within the section

### Values JSON
```json
{
  "entryid": "entry-001",
  "templatename": "Employee Satisfaction Questionnaire",
  "submittedat": "2024-01-15T14:30:00Z",
  "submittedby": "John Doe",
  "remarks": "Completed employee satisfaction questionnaire",
  "values": [
    {
      "sectionname": "Personal Information",
      "fieldlabel": "Full Name",
      "value": "John Doe"
    },
    {
      "sectionname": "Work Environment",
      "fieldlabel": "How would you rate your overall work environment?",
      "value": "Good"
    }
  ]
}
```

## Multi-Level Section Hierarchy

Sections can have parent-child relationships:
- Root sections have `parentsectionid: null`
- Child sections reference their parent via `parentsectionid`
- Supports unlimited nesting levels
- Each section (including nested) must have a `pageid`

Example:
```json
{
  "sectionid": "section-002",
  "sectionname": "Location Details",
  "pageid": "page-001",
  "parentsectionid": null,
  "sortorder": 1
},
{
  "sectionid": "section-003",
  "sectionname": "Sub Location - Warehouse A",
  "pageid": "page-001",
  "parentsectionid": "section-002",
  "sortorder": 1
}
```

## Usage in PowerApps

1. Add the PCF component to your form
2. Set the following properties:
   - **TemplatesJson**: Copy contents of `example_templates.json`
   - **PagesJson**: Copy contents of `example_pages.json`
   - **SectionsJson**: Copy contents of `example_sections.json`
   - **FieldMapsJson**: Copy contents of `example_fieldMaps.json`
   - **ValuesJson**: (Optional) Copy contents of `example_values.json` for pre-filled data

## Questionnaire-Style Layout

Type4 is designed for **questionnaire-style forms** where:
- **Fields take full width** of the section (one field per row)
- Fields are displayed in a **single column layout**
- Perfect for surveys, questionnaires, and forms with sequential questions
- Each field spans the entire width for better readability

## Notes

- All IDs should be unique within their respective entity types
- `pageid` in sections must match an existing `pageid` in pages JSON
- `sectionid` in fieldMaps must match an existing `sectionid` in sections JSON
- `templateid` should be consistent across pages and sections
- The first page (lowest sortorder) will be displayed by default
- Users can switch between pages using the dropdown selector
- Fields automatically take full width (questionnaire style)

