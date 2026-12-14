/* Live browser illustration of the Contact update strategies.
 * This executes JavaScript, not the Java application or its test suite.
 * Validation follows the reviewed Contact.java and Validation.java behavior.
 */
(() => {
  "use strict";

  const fields = Object.freeze(["firstName", "lastName", "phone", "address"]);

  class ValidationFailure extends Error {
    constructor(field, message) {
      super(message);
      this.name = "ValidationFailure";
      this.field = field;
    }
  }

  function requireRecord(value, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError(`${label} must be a record with the four Contact fields`);
    }
    for (const field of fields) {
      if (
        !Object.prototype.hasOwnProperty.call(value, field) ||
        (value[field] !== null && typeof value[field] !== "string")
      ) {
        throw new TypeError(`${label}.${field} must be a string or null`);
      }
    }
  }

  // Java String.trim() removes UTF-16 units <= U+0020, not JS trim's wider set.
  function javaTrim(value) {
    let start = 0;
    let end = value.length;
    while (start < end && value.charCodeAt(start) <= 0x20) start += 1;
    while (end > start && value.charCodeAt(end - 1) <= 0x20) end -= 1;
    return value.slice(start, end);
  }

  // Character.isWhitespace / String.isBlank behavior of the checked Java 21 source.
  function javaIsBlank(value) {
    return !/[^\u0009-\u000D\u001C-\u0020\u1680\u2000-\u2006\u2008-\u200A\u2028\u2029\u205F\u3000]/u.test(
      value
    );
  }

  function validate(value, field) {
    if (value === null || javaIsBlank(value)) {
      throw new ValidationFailure(field, `${field} must not be null or blank`);
    }
    if (field === "phone") {
      // Checking every character avoids JS $ accepting a position before a newline.
      if (/[^0-9]/u.test(value)) {
        throw new ValidationFailure(field, "phone must only contain digits 0-9");
      }
      if (value.length !== 10) {
        throw new ValidationFailure(field, "phone must be exactly 10 digits");
      }
      return value;
    }
    const trimmed = javaTrim(value);
    const maximum = field === "address" ? 30 : 10;
    // Both Java String.length() and JS length count UTF-16 code units.
    if (trimmed.length < 1 || trimmed.length > maximum) {
      throw new ValidationFailure(field, `${field} length must be between 1 and ${maximum}`);
    }
    return trimmed;
  }

  /**
   * Run one update from an independent Contact record.
   * initial/proposed contain string-or-null values for the four mutable fields.
   * Initial values are validated and normalized like the Contact constructor;
   * an invalid initial record throws RangeError because no update can start.
   * Unsupported records, field types, and variant names throw explicitly.
   * Results and inputs share no mutable record objects.
   */
  function runUpdate(initial, proposed, variant) {
    if (variant !== "correct" && variant !== "incorrect") {
      throw new RangeError('variant must be "correct" or "incorrect"');
    }
    requireRecord(initial, "initial");
    requireRecord(proposed, "proposed");

    const stored = {};
    try {
      for (const field of fields) stored[field] = validate(initial[field], field);
    } catch (error) {
      if (!(error instanceof ValidationFailure)) throw error;
      throw new RangeError(`Invalid initial contact: ${error.message}`);
    }

    const validated = {};
    try {
      for (const field of fields) {
        const value = validate(proposed[field], field);
        if (variant === "incorrect") stored[field] = value;
        else validated[field] = value;
      }
      if (variant === "correct") {
        for (const field of fields) stored[field] = validated[field];
      }
      return { status: "accepted", rejectedField: null, message: null, stored };
    } catch (error) {
      if (!(error instanceof ValidationFailure)) throw error;
      return { status: "rejected", rejectedField: error.field, message: error.message, stored };
    }
  }

  const model = Object.freeze({ runUpdate });
  Object.defineProperty(globalThis, "ContactUpdateModel", {
    value: model,
    enumerable: true,
    writable: false,
    configurable: false
  });
  if (typeof module !== "undefined" && module.exports) module.exports = model;
})();
