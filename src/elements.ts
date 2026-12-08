// How elements fit together beyond child views. Most children are views their parent lays out, but some go into a
// property of the parent: a page's ActionBar, an ActionBar's items, a label's FormattedString and its spans, a
// SegmentedBar's or TabView's items, a TabViewItem's view. NativeScript's XML builder makes the same choices in each
// class's _addChildFromBuilder; these rules repeat them so the DOM shim can apply them as Glimmer inserts and removes
// elements, in order and in both directions.

export interface Slot {
  /** The parent's property the child goes into. */
  property: string;
  /** Whether the property holds a list of children rather than one. */
  list?: boolean;
  /**
   * For an element's childSlot: the element doesn't go into a list of its own parent until this property is filled.
   * Glimmer puts an element in its parent before the element's children exist, and a TabView refuses an item that has
   * no view yet.
   */
  required?: boolean;
}

export interface ElementDefinition {
  /** Where this element goes inside a parent with one of these tags, instead of being one of its views. */
  slotIn?: Record<string, Slot>;
  /** Where every child of this element goes that has no slotIn rule of its own for it. */
  childSlot?: Slot;
}

const definitions = new Map<string, ElementDefinition>();

/** Adds or extends the rules for a tag. Plugins with composite views (a pager and its items…) describe them here. */
export function defineElement(tag: string, definition: ElementDefinition): void {
  const current = definitions.get(tag);
  definitions.set(tag, {
    slotIn: { ...current?.slotIn, ...definition.slotIn },
    childSlot: definition.childSlot ?? current?.childSlot,
  });
}

/** The property a `childTag` element goes into inside a `parentTag` element, or undefined when it's a child view. */
export function slotFor(parentTag: string, childTag: string): Slot | undefined {
  return definitions.get(childTag)?.slotIn?.[parentTag] ?? definitions.get(parentTag)?.childSlot;
}

/** Whether a `tag` element is held back from its parent's list until its own child is in: see Slot.required. */
export function waitsForChild(tag: string): boolean {
  return definitions.get(tag)?.childSlot?.required === true;
}

const TEXT_TAGS = ['label', 'button', 'textField', 'textView'];

defineElement('actionBar', { slotIn: { page: { property: 'actionBar' } }, childSlot: { property: 'titleView' } });
defineElement('navigationButton', { slotIn: { actionBar: { property: 'navigationButton' } } });
defineElement('actionItem', {
  slotIn: { actionBar: { property: 'actionItems', list: true } },
  childSlot: { property: 'actionView' },
});
defineElement('formattedString', {
  slotIn: Object.fromEntries(TEXT_TAGS.map((tag) => [tag, { property: 'formattedText' }])),
});
defineElement('span', { slotIn: { formattedString: { property: 'spans', list: true } } });
defineElement('segmentedBar', { childSlot: { property: 'items', list: true } });
defineElement('tabView', { childSlot: { property: 'items', list: true } });
defineElement('tabViewItem', { childSlot: { property: 'view', required: true } });
