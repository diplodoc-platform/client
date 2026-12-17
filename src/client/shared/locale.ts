// Use the public JSON exports. The Components runtime configures process-wide i18n.
import ar from '@diplodoc/components/i18n/ar.json' with {type: 'json'};
import bg from '@diplodoc/components/i18n/bg.json' with {type: 'json'};
import cs from '@diplodoc/components/i18n/cs.json' with {type: 'json'};
import el from '@diplodoc/components/i18n/el.json' with {type: 'json'};
import en from '@diplodoc/components/i18n/en.json' with {type: 'json'};
import es from '@diplodoc/components/i18n/es.json' with {type: 'json'};
import et from '@diplodoc/components/i18n/et.json' with {type: 'json'};
import fr from '@diplodoc/components/i18n/fr.json' with {type: 'json'};
import he from '@diplodoc/components/i18n/he.json' with {type: 'json'};
import kk from '@diplodoc/components/i18n/kk.json' with {type: 'json'};
import pt from '@diplodoc/components/i18n/pt.json' with {type: 'json'};
import ru from '@diplodoc/components/i18n/ru.json' with {type: 'json'};
import tr from '@diplodoc/components/i18n/tr.json' with {type: 'json'};
import uz from '@diplodoc/components/i18n/uz.json' with {type: 'json'};
import zhTw from '@diplodoc/components/i18n/zh-tw.json' with {type: 'json'};
import zh from '@diplodoc/components/i18n/zh.json' with {type: 'json'};

const dictionaries = new Map(
    Object.entries({ar, bg, cs, el, en, es, et, fr, he, kk, pt, ru, tr, uz, zhTw, zh}),
);

function languageTag(lang: string) {
    return lang.toLowerCase().replaceAll('_', '-');
}

export function getLocale(language: string) {
    const tag = languageTag(language);
    // Components names the Traditional Chinese dictionary zhTw. Intl needs a BCP 47 tag.
    const key = /^(zhtw|zh-(tw|hant))(-|$)/u.test(tag) ? 'zhTw' : tag.split('-')[0];
    const messages = dictionaries.get(key);
    const lang = messages ? key : 'en';

    // Preserve the reader's more specific English and Russian labels.
    function label(english: string, russian: string, translated: string) {
        if (lang === 'en') return english;
        return lang === 'ru' ? russian : translated;
    }

    return {lang, localeCode: lang === 'zhTw' ? 'zh-TW' : lang, messages: messages ?? en, label};
}

// Match the publisher when a standard host omits the document direction.
export function getDirection(language: string) {
    return /^(ar|arc|ckb|dv|fa|ha|he|khw|ks|ps|sd|ur|uz-af|yi)(-|$)/u.test(languageTag(language))
        ? 'rtl'
        : 'ltr';
}
