import { rgb, StandardFonts, type PDFDocument } from 'pdf-lib'
import type { FormField } from '@/types/form'

/**
 * Bakes our form field model into a real interactive PDF AcroForm using
 * pdf-lib's high-level Form API (form.createTextField / createCheckBox /
 * createRadioGroup / createDropdown / createOptionList / createButton).
 * The resulting fields are genuine, fillable PDF form fields that work in
 * Acrobat and any other compliant reader.
 *
 * Extension point: pdf-lib's form API has no dedicated creator for /FT /Sig
 * (cryptographic signature) fields, so the 'signature' field type here is
 * rendered as a plain placeholder box/label rather than a real signature
 * field -- see src/signatures for the (visual-only) signing flow instead.
 */
export async function bakeFormFieldsIntoPdf(pdfDoc: PDFDocument, fields: FormField[]) {
  if (fields.length === 0) return
  const form = pdfDoc.getForm()
  const pages = pdfDoc.getPages()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)

  const radioGroups = new Map<string, FormField[]>()

  for (const field of fields) {
    const page = pages[field.pageIndex]
    if (!page) continue
    const pageHeight = page.getHeight()
    const y = pageHeight - (field.y + field.height)
    const textColor = hexColor(field.fontColor)

    try {
      switch (field.type) {
        case 'text': {
          const tf = form.createTextField(uniqueName(form, field.name))
          if (field.defaultValue) tf.setText(field.defaultValue)
          tf.setFontSize(field.fontSize)
          if (field.required) tf.enableRequired()
          if (field.readOnly) tf.enableReadOnly()
          tf.addToPage(page, { x: field.x, y, width: field.width, height: field.height, textColor, font })
          break
        }
        case 'checkbox': {
          const cb = form.createCheckBox(uniqueName(form, field.name))
          cb.addToPage(page, { x: field.x, y, width: field.width, height: field.height })
          if (field.defaultValue === 'true' || field.defaultValue === 'on') cb.check()
          if (field.required) cb.enableRequired()
          break
        }
        case 'radio': {
          const key = field.groupName || field.name
          if (!radioGroups.has(key)) radioGroups.set(key, [])
          radioGroups.get(key)!.push(field)
          break
        }
        case 'dropdown': {
          const dd = form.createDropdown(uniqueName(form, field.name))
          dd.setOptions((field.options ?? []).map((o) => o.value))
          if (field.defaultValue) dd.select(field.defaultValue)
          if (field.required) dd.enableRequired()
          dd.addToPage(page, { x: field.x, y, width: field.width, height: field.height, font })
          break
        }
        case 'listbox': {
          const ol = form.createOptionList(uniqueName(form, field.name))
          ol.setOptions((field.options ?? []).map((o) => o.value))
          if (field.defaultValue) ol.select(field.defaultValue)
          ol.addToPage(page, { x: field.x, y, width: field.width, height: field.height, font })
          break
        }
        case 'button': {
          const btn = form.createButton(uniqueName(form, field.name))
          btn.addToPage(field.defaultValue || 'Button', page, {
            x: field.x,
            y,
            width: field.width,
            height: field.height,
            font,
            borderColor: rgb(0.4, 0.4, 0.4),
            borderWidth: 1,
          })
          break
        }
        case 'signature': {
          page.drawRectangle({
            x: field.x,
            y,
            width: field.width,
            height: field.height,
            borderColor: rgb(0.4, 0.4, 0.4),
            borderWidth: 1,
            borderDashArray: [4, 3],
          })
          page.drawText('Signatur', { x: field.x + 4, y: y + field.height / 2 - 4, size: 9, font, color: rgb(0.5, 0.5, 0.5) })
          break
        }
      }
    } catch (err) {
      console.warn(`Failed to bake form field "${field.name}"`, err)
    }
  }

  for (const [groupName, groupFields] of radioGroups) {
    try {
      const group = form.createRadioGroup(uniqueName(form, groupName))
      let selected: string | null = null
      for (const field of groupFields) {
        const page = pages[field.pageIndex]
        if (!page) continue
        const pageHeight = page.getHeight()
        const optionValue = field.defaultValue || field.name
        group.addOptionToPage(optionValue, page, {
          x: field.x,
          y: pageHeight - (field.y + field.height),
          width: field.width,
          height: field.height,
        })
        if (field.value === 'selected') selected = optionValue
      }
      if (selected) group.select(selected)
      if (groupFields[0]?.required) group.enableRequired()
    } catch (err) {
      console.warn(`Failed to bake radio group "${groupName}"`, err)
    }
  }
}

function hexColor(hex: string) {
  const m = hex.replace('#', '')
  return rgb(parseInt(m.substring(0, 2), 16) / 255, parseInt(m.substring(2, 4), 16) / 255, parseInt(m.substring(4, 6), 16) / 255)
}

function uniqueName(form: ReturnType<PDFDocument['getForm']>, base: string): string {
  let name = base || 'Feld'
  let i = 1
  while (form.getFieldMaybe(name)) {
    name = `${base}_${i++}`
  }
  return name
}
