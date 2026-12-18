import { isAfter, isSameDay, parseISO } from 'date-fns';

import { FeatureToggle } from '../../../../../universal/config/feature-toggles.ts';
import {
  defaultDateFormat,
  isDateInPast,
} from '../../../../../universal/helpers/date.ts';
import type { GenericDocument } from '../../../../../universal/types/App.types.ts';
import type {
  ActieOmschrijvingen,
  ZorgnedAanvraagTransformed,
  ZorgnedStatusLineItemTransformerConfig,
} from '../../../zorgned/zorgned-types.ts';
import {
  DOCUMENT_PGB_BESLUIT,
  DOCUMENT_TITLE_BESLUIT_STARTS_WITH,
  DOCUMENT_TITLE_MEER_INFORMATIE_STARTS_WITH,
  DOCUMENT_UPLOAD_LINK_MEER_INFORMATIE,
  MINIMUM_REQUEST_DATE_FOR_DOCUMENTS,
  WMO_ACTIONS,
  WMO_DISPLAY_STATUS,
} from '../wmo-config.ts';

export const FAKE_DECISION_DOCUMENT_ID = 'besluit-document-mist';

function getLastDocumentStartsWithTitle(
  documents: GenericDocument[] | undefined,
  title: string
) {
  return (
    documents?.findLast((document) => document?.title.startsWith(title)) ?? null
  );
}

export function getDecisionDocument(documents: GenericDocument[]) {
  return getLastDocumentStartsWithTitle(
    documents,
    DOCUMENT_TITLE_BESLUIT_STARTS_WITH
  );
}

export function getDocumentDecisionDate(documents: GenericDocument[]) {
  return getDecisionDocument(documents)?.datePublished ?? null;
}

export function hasDecision(aanvraag: ZorgnedAanvraagTransformed) {
  const isDecisionDateActive = isDocumentDecisionDateActive(
    aanvraag.datumAanvraag
  );
  const hasDecisionDocument = !!getDecisionDocument(aanvraag.documenten);
  const hasDecision = isDecisionDateActive
    ? hasDecisionDocument
    : !!aanvraag.resultaat;

  return hasDecision;
}

function getDecisionDate(
  aanvraag: ZorgnedAanvraagTransformed,
  doTransformDate: boolean = false
) {
  let decisionDate = isDocumentDecisionDateActive(aanvraag.datumAanvraag)
    ? getDocumentDecisionDate(aanvraag.documenten)
    : aanvraag.datumBesluit;

  if (doTransformDate && decisionDate) {
    decisionDate = defaultDateFormat(decisionDate);
  }
  return decisionDate ?? null;
}

// This is used for theme "Zorg en ondersteuning", which is still based on documents.
// When we can use the actions for this theme, make use of getActionDate
export function getDocumentMeerInformatieDate(documents: GenericDocument[]) {
  return (
    getLastDocumentStartsWithTitle(
      documents,
      DOCUMENT_TITLE_MEER_INFORMATIE_STARTS_WITH
    )?.datePublished ?? null
  );
}

export function hasMeerInformatieNodig(aanvraag: ZorgnedAanvraagTransformed) {
  return aanvraag.documenten.some((document) =>
    document.title.startsWith(DOCUMENT_TITLE_MEER_INFORMATIE_STARTS_WITH)
  );
}

export function getActionDate(
  aanvraag: ZorgnedAanvraagTransformed,
  actieOmschrijving: ActieOmschrijvingen
) {
  return aanvraag.procesAanvraagActies?.find(
    (aanvraagActie) =>
      aanvraagActie.omschrijving.toLowerCase() === actieOmschrijving
  )?.datum;
}

export function hasAction(
  aanvraag: ZorgnedAanvraagTransformed,
  actieOmschrijving: ActieOmschrijvingen
) {
  return !!aanvraag?.procesAanvraagActieOmschrijvingen?.some(
    (aanvraagActie) => {
      return aanvraagActie.toLowerCase() === actieOmschrijving;
    }
  );
}

export function isMeerInformatieVerzoekAfterDecision(
  aanvraag: ZorgnedAanvraagTransformed
) {
  const dateVerzoek = getActionDate(
    aanvraag,
    WMO_ACTIONS.VERZOEK_MEER_INFORMATIE
  );
  const dateBesluit = getDecisionDate(aanvraag);

  return (
    !!dateVerzoek &&
    !!dateBesluit &&
    isAfter(parseISO(dateVerzoek), parseISO(dateBesluit))
  );
}

export function isMeerInformatieOntvangenVisible(
  aanvraag: ZorgnedAanvraagTransformed
) {
  const hasMeerInformatieVerzoek = hasAction(
    aanvraag,
    WMO_ACTIONS.VERZOEK_MEER_INFORMATIE
  );
  const hasInBehandeling = hasAction(aanvraag, WMO_ACTIONS.IN_BEHANDELING);
  const aanvraagHasDecision = hasDecision(aanvraag);

  if (
    !hasMeerInformatieVerzoek ||
    isMeerInformatieVerzoekAfterDecision(aanvraag) ||
    (!hasInBehandeling && !aanvraagHasDecision)
  ) {
    return false;
  }

  if (aanvraagHasDecision) {
    return true;
  }

  const dateInBehandeling = getActionDate(aanvraag, WMO_ACTIONS.IN_BEHANDELING);
  const dateVerzoek = getActionDate(
    aanvraag,
    WMO_ACTIONS.VERZOEK_MEER_INFORMATIE
  );

  return !(
    dateInBehandeling &&
    dateVerzoek &&
    isAfter(parseISO(dateVerzoek), parseISO(dateInBehandeling))
  );
}

export function isAfterWCAGValidDocumentsDate(date: string) {
  return isAfter(parseISO(date), MINIMUM_REQUEST_DATE_FOR_DOCUMENTS);
}

export function isCancelled(aanvraag: ZorgnedAanvraagTransformed) {
  // We consider an aanvraag cancelled if the start and end date of the validity are the same.
  // This is based on the data we have, but it is not 100% certain that this will always be the case.
  return aanvraag.datumIngangGeldigheid && aanvraag.datumEindeGeldigheid
    ? aanvraag.datumIngangGeldigheid === aanvraag.datumEindeGeldigheid
    : false;
}

export function isEindeGeldigheidVerstreken(
  datumEindeGeldigheid: string | null,
  compareDate: Date
) {
  const isEindeGeldigheidVerstreken = datumEindeGeldigheid
    ? isSameDay(parseISO(datumEindeGeldigheid), compareDate) ||
      isDateInPast(datumEindeGeldigheid, compareDate)
    : false;

  return isEindeGeldigheidVerstreken;
}

// TODO: Determine if there are any other conditions that can be used.
// For example we might want to enable the document decision date based on a fixed date.
// It's unknown right now if all the existing data (documents) adhere to the updated document names.
export function isDocumentDecisionDateActive(datumAanvraag: string) {
  return (
    isAfterWCAGValidDocumentsDate(datumAanvraag) &&
    FeatureToggle.zorgnedDocumentDecisionDateActive
  );
}

export function decisionParagraph(aanvraag: ZorgnedAanvraagTransformed) {
  let paragraph = '<p>In de brief leest u meer over dit besluit. ';
  if (isAfterWCAGValidDocumentsDate(aanvraag.datumAanvraag)) {
    paragraph += 'De brief staat bovenaan deze pagina.';
  } else {
    paragraph += 'De brief is per post naar u verstuurd.';
  }
  paragraph += '</p>';

  return paragraph;
}

export const AANVRAAG: ZorgnedStatusLineItemTransformerConfig = {
  status: WMO_DISPLAY_STATUS.AANVRAAG_ONTVANGEN,
  datePublished: '',
  isChecked: () => true,
  isActive: () => false,
  description: () => {
    return '<p>Uw aanvraag is ontvangen.</p>';
  },
};

export const MEER_INFORMATIE: ZorgnedStatusLineItemTransformerConfig = {
  status: WMO_DISPLAY_STATUS.MEER_INFORMATIE_NODIG,
  isVisible: (aanvraag) => hasMeerInformatieNodig(aanvraag),
  datePublished: (aanvraag) =>
    getDocumentMeerInformatieDate(aanvraag.documenten) ?? '',
  isChecked: () => true,
  isActive: (aanvraag) =>
    hasMeerInformatieNodig(aanvraag) && !hasDecision(aanvraag),
  description: () => {
    return `<p>Wij kunnen uw aanvraag nog niet beoordelen. U moet meer informatie aanleveren. Dat kan op 2 manieren:</p>
      <p>Uploaden via <a rel="noreferrer" class="ams-link ams-link--inline" href="${DOCUMENT_UPLOAD_LINK_MEER_INFORMATIE}">amsterdam.nl/zorgdocumenten</a> of opsturen naar ons gratis antwoordnummer:</p>
      <p>Gemeente Amsterdam <br />
      Services & Data <br />
      Antwoordnummer 9087 <br />
      1000 VV Amsterdam</p>`;
  },
};

// Currently only used for "Onderwijs en Jeugd (LLV)", later this can be used for "Zorg en Ondersteuning"
export const MEER_INFORMATIE_ONTVANGEN: ZorgnedStatusLineItemTransformerConfig =
  {
    status: WMO_DISPLAY_STATUS.MEER_INFORMATIE_ONTVANGEN,
    isVisible: (aanvraag) => isMeerInformatieOntvangenVisible(aanvraag),
    datePublished: (aanvraag) =>
      getActionDate(aanvraag, WMO_ACTIONS.IN_BEHANDELING) ?? '',
    isChecked: () => true,
    isActive: (aanvraag) =>
      !hasDecision(aanvraag) &&
      !hasAction(aanvraag, WMO_ACTIONS.IN_BEHANDELING),
    description: () => {
      return '<p>Bedankt voor de aanvullende gegevens. Uw melding wordt nu behandeld.</p>';
    },
  };

export const IN_BEHANDELING: ZorgnedStatusLineItemTransformerConfig = {
  status: WMO_DISPLAY_STATUS.IN_BEHANDELING,
  datePublished: (aanvraag) => aanvraag.datumBesluit || '', // NOTE: Zorgneds datumAfgifte is used by OJZD to set status to  "In behandeling"
  isChecked: (aanvraag) => !!aanvraag.datumBesluit,
  isActive: (aanvraag) =>
    !!aanvraag.datumBesluit &&
    !hasDecision(aanvraag) &&
    !hasMeerInformatieNodig(aanvraag),
  description: () => {
    return '<p>Uw aanvraag is in behandeling.</p>';
  },
};

export function getTransformerConfigBesluit(
  isActive: ZorgnedStatusLineItemTransformerConfig['isActive'],
  useAsProduct: boolean
): ZorgnedStatusLineItemTransformerConfig {
  return {
    status: WMO_DISPLAY_STATUS.BESLUIT_GENOMEN,
    datePublished: (aanvraag) => getDecisionDate(aanvraag) ?? '',
    isChecked: (aanvraag) => hasDecision(aanvraag),
    isActive,
    isVisible: (aanvraag) => {
      return (
        getDecisionDocument(aanvraag.documenten)?.id !==
        FAKE_DECISION_DOCUMENT_ID
      );
    },
    description: (aanvraag) => {
      if (hasDecision(aanvraag)) {
        return `<p>${
          aanvraag.resultaat === 'toegewezen'
            ? `U krijgt ${
                useAsProduct ? 'een ' : ''
              }${aanvraag.titel} ${aanvraag.datumIngangGeldigheid ? `per ${defaultDateFormat(aanvraag.datumIngangGeldigheid)}` : ''}`
            : `U krijgt geen ${aanvraag.titel}`
        }.</p>
      ${decisionParagraph(aanvraag)}
      `;
      }
      return '<p>Er is nog geen besluit over uw melding. Zodra er een besluit is, kunt u het hier bekijken.</p>';
    },
  };
}

export const EINDE_RECHT: ZorgnedStatusLineItemTransformerConfig = {
  status: WMO_DISPLAY_STATUS.EINDE_RECHT,
  datePublished: (aanvraag) =>
    (aanvraag.isActueel ? '' : aanvraag.datumEindeGeldigheid) || '',
  isVisible: (aanvraag) => {
    return hasDecision(aanvraag) && aanvraag.resultaat !== 'afgewezen';
  },
  isChecked: (aanvraag) => aanvraag.isActueel === false,
  isActive: (aanvraag) => aanvraag.isActueel === false,
  description: (aanvraag) =>
    `<p>${
      aanvraag.isActueel
        ? `Als uw recht op ${aanvraag.titel} stopt, krijgt u hiervan bericht.`
        : `Uw recht op ${aanvraag.titel} is beëindigd${aanvraag.datumEindeGeldigheid ? ` per ${defaultDateFormat(aanvraag.datumEindeGeldigheid)}` : ''}.`
    }</p>
    `,
};

export const EINDE_RECHT_PGB: ZorgnedStatusLineItemTransformerConfig = {
  ...EINDE_RECHT,
  description: (aanvraag) =>
    `<p>
      ${(() => {
        if (!aanvraag.datumEindeGeldigheid) {
          return '';
        }
        return aanvraag.isActueel
          ? `Uw recht op ${aanvraag.titel} stopt${aanvraag.datumEindeGeldigheid ? ` op ${defaultDateFormat(aanvraag.datumEindeGeldigheid)}` : ''}.`
          : `Uw recht op ${aanvraag.titel} is beëindigd${aanvraag.datumEindeGeldigheid ? ` per ${defaultDateFormat(aanvraag.datumEindeGeldigheid)}` : ''}.`;
      })()}
    </p>
    ${
      aanvraag.isActueel && aanvraag.leveringsVorm === 'PGB'
        ? `
          <p>Wilt u verlenging aanvragen, dan moet u dat 8 weken voor ${aanvraag.datumEindeGeldigheid ? `${defaultDateFormat(aanvraag.datumEindeGeldigheid)}` : 'de einddatum'} doen.</p>
          <p>Kijk in uw besluit of op <a rel="noreferrer" class="ams-link ams-link--inline" href="${DOCUMENT_PGB_BESLUIT}">amsterdam.nl/pgb</a> voor meer informatie.</p>`
        : ''
    }
    `,
};

export function isDelivered(
  sourceData: ZorgnedAanvraagTransformed,
  compareDate: Date
) {
  return (
    !!sourceData.datumBeginLevering &&
    isDateInPast(sourceData.datumBeginLevering, compareDate)
  );
}

export function isDeliveryStopped(
  sourceData: ZorgnedAanvraagTransformed,
  compareDate: Date
) {
  return (
    !!sourceData.datumEindeLevering &&
    isDateInPast(sourceData.datumEindeLevering, compareDate)
  );
}

export function isDeliveredStatusActive(
  aanvraag: ZorgnedAanvraagTransformed,
  compareDate: Date
) {
  return (
    aanvraag.isActueel &&
    isDelivered(aanvraag, compareDate) &&
    !isDeliveryStopped(aanvraag, compareDate) &&
    !isEindeGeldigheidVerstreken(aanvraag.datumEindeGeldigheid, compareDate)
  );
}

export function isDecisionStatusActive(aanvraag: ZorgnedAanvraagTransformed) {
  if (aanvraag.resultaat === 'toegewezen') {
    return (
      hasDecision(aanvraag) &&
      !isEindeGeldigheidVerstreken(aanvraag.datumEindeGeldigheid, new Date())
    );
  }
  if (aanvraag.resultaat === 'afgewezen') {
    return true;
  }
  return false;
}

export function isDecisionWithDeliveryStatusActive(
  aanvraag: ZorgnedAanvraagTransformed,
  today: Date
) {
  return (
    aanvraag.resultaat === 'afgewezen' ||
    (isDecisionStatusActive(aanvraag) &&
      !isOpdrachtGegeven(aanvraag, today) &&
      !isDelivered(aanvraag, today))
  );
}

export function isDeliveryStepVisible(
  aanvraag: ZorgnedAanvraagTransformed,
  today: Date
) {
  return (
    hasDecision(aanvraag) &&
    aanvraag.resultaat !== 'afgewezen' &&
    (isDelivered(aanvraag, today) ||
      // Not yet delivered and not ended yet.
      (!isDelivered(aanvraag, today) &&
        !isEindeGeldigheidVerstreken(aanvraag.datumEindeGeldigheid, today)))
  );
}

export function isOpdrachtGegeven(
  sourceData: ZorgnedAanvraagTransformed,
  compareDate: Date
) {
  return (
    !!sourceData.datumOpdrachtLevering &&
    isDateInPast(sourceData.datumOpdrachtLevering, compareDate)
  );
}

export function isOpdrachtGegevenVisible(
  aanvraag: ZorgnedAanvraagTransformed,
  today: Date
) {
  return (
    hasDecision(aanvraag) &&
    aanvraag.resultaat !== 'afgewezen' &&
    (isOpdrachtGegeven(aanvraag, today) ||
      // Not yet given and not ended yet.
      (!isOpdrachtGegeven(aanvraag, today) &&
        !isEindeGeldigheidVerstreken(aanvraag.datumEindeGeldigheid, today)))
  );
}

export function isGeleverdVisible(
  aanvraag: ZorgnedAanvraagTransformed,
  today: Date
) {
  return (
    hasDecision(aanvraag) &&
    aanvraag.resultaat !== 'afgewezen' &&
    (isOpdrachtGegeven(aanvraag, today) ||
      // Not yet delivered and not ended yet.
      (!isOpdrachtGegeven(aanvraag, today) &&
        !isEindeGeldigheidVerstreken(aanvraag.datumEindeGeldigheid, today)))
  );
}
