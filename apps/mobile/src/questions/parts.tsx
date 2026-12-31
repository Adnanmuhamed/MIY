import type { UnderstandInput } from '@miy/shared';
import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type DimensionValue } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Cell, Drawing, Food, Icon, Tick, Txt } from '@/components/ui';
import { understand } from '@/lib/queries';
import { color, face, radius } from '@/theme';
import { andList } from '@/utils/format';

export const toggle = <T,>(list: T[] | undefined, item: T): T[] =>
  list?.includes(item) ? list.filter((x) => x !== item) : [...(list ?? []), item];

/** Tiles in columns, with equal gaps. */
export function Grid({ columns, children }: { columns: number; children: ReactNode[] }) {
  const width: DimensionValue = `${100 / columns}%`;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>
      {children.map((child, i) => (
        <View key={i} style={{ width, padding: 4 }}>
          {child}
        </View>
      ))}
    </View>
  );
}

export function Words({ label, sub, size }: { label: string; sub?: string; size?: number }) {
  return (
    <View style={{ flexShrink: 1 }}>
      <Txt as="name" style={size ? { fontSize: size, lineHeight: size + 5 } : null}>
        {label}
      </Txt>
      {sub ? <Txt as="small">{sub}</Txt> : null}
    </View>
  );
}

/** Picture on the left, words, tick on the right. */
export function RowTile({
  on,
  onPress,
  label,
  sub,
  art,
}: {
  on: boolean;
  onPress: () => void;
  label: string;
  sub?: string;
  art: string;
}) {
  return (
    <Cell
      on={on}
      onPress={onPress}
      label={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingLeft: 10,
        paddingRight: 14,
        minHeight: 80,
      }}
    >
      <Drawing id={art} size={54} />
      <View style={{ flex: 1 }}>
        <Words label={label} sub={sub} />
      </View>
      <Tick on={on} />
    </Cell>
  );
}

/** Photo above, words below, tick on the photo. */
export function PhotoTile({
  on,
  onPress,
  label,
  sub,
  photo,
  height,
  role,
}: {
  on: boolean;
  onPress: () => void;
  label: string;
  sub?: string;
  photo: string;
  height: number;
  role?: 'checkbox' | 'radio';
}) {
  return (
    <Cell on={on} onPress={onPress} label={label} role={role} style={{ flex: 1 }}>
      <Food art={`photo:${photo}`} large style={{ height, alignSelf: 'stretch' }} />
      <View style={{ position: 'absolute', top: 8, right: 8 }}>
        <Tick on={on} />
      </View>
      <View style={{ padding: 12, flex: 1 }}>
        <Words label={label} sub={sub} />
      </View>
    </Cell>
  );
}

/** Drawing on top, name below: tools and world kitchens. */
export function ArtTile({
  on,
  onPress,
  label,
  art,
  centre,
}: {
  on: boolean;
  onPress: () => void;
  label: string;
  art: string;
  centre?: boolean;
}) {
  return (
    <Cell
      on={on}
      onPress={onPress}
      label={label}
      style={{ flex: 1, padding: 10, gap: 8, alignItems: centre ? 'center' : 'flex-start' }}
    >
      <Drawing id={art} size={54} />
      <Txt
        as="name"
        style={{
          fontSize: centre ? 15 : 16,
          lineHeight: 20,
          textAlign: centre ? 'center' : 'left',
        }}
      >
        {label}
      </Txt>
      <View style={{ position: 'absolute', top: 6, right: 6 }}>
        <Tick on={on} size={24} />
      </View>
    </Cell>
  );
}

/** Words on the left, picture filling the right side. */
export function BandTile({
  on,
  onPress,
  label,
  sub,
  photo,
  image,
  role,
}: {
  on: boolean;
  onPress: () => void;
  label: string;
  sub?: string;
  photo?: string;
  image?: number;
  role?: 'checkbox' | 'radio';
}) {
  return (
    <Cell
      on={on}
      onPress={onPress}
      label={label}
      role={role}
      style={{ flexDirection: 'row', minHeight: 116 }}
    >
      <View style={{ flex: 1, justifyContent: 'center', padding: 14 }}>
        <Words label={label} sub={sub} />
      </View>
      {image ? (
        <Image source={image} style={{ width: 130, alignSelf: 'stretch' }} contentFit="cover" />
      ) : (
        <Food art={`photo:${photo}`} large style={{ width: 130, alignSelf: 'stretch' }} />
      )}
      <View style={{ position: 'absolute', top: 8, right: 8 }}>
        <Tick on={on} />
      </View>
    </Cell>
  );
}

const key = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

let pending: (() => void) | null = null;
/** Adds what is still in the field, so nothing typed is lost when they go on. */
export const flushTyped = () => pending?.();

/** A field where people type things of their own. Words we already list are ticked instead of repeated. */
export function TypeOwn({
  field,
  own,
  onAdd,
  onRemove,
  label,
  placeholder,
  alias = {},
  fold,
}: {
  field: UnderstandInput['field'];
  own: string[];
  onAdd: (words: string[]) => void;
  onRemove: (word: string) => void;
  label: string;
  placeholder: string;
  alias?: Record<string, string>;
  fold?: { title: string; sub: string };
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(!fold);
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const add = () => {
    const words = text
      .split(',')
      .map((w) => w.trim().replace(/\s+/g, ' '))
      .filter((w) => key(w));
    if (!words.length) return;
    onAdd(words.map((w) => alias[key(w)] ?? w.charAt(0).toUpperCase() + w.slice(1)));
    setText('');
    setSaid('');
    const fresh = words.filter((w) => !alias[key(w)]);
    if (field === 'stores' || !fresh.length) return;
    // Only a kindness: typed words count even when this answer never comes.
    understand({ field, text: fresh.join(', ') })
      .then(({ understood, unknown }) => {
        const read = understood.filter((u) => key(u.meaning) !== key(u.word)).map((u) => u.meaning);
        setSaid(
          unknown.length
            ? t('q.strange', { words: andList(unknown) })
            : read.length
              ? t('q.reads', { meaning: andList(read) })
              : '',
        );
      })
      .catch(() => {});
  };
  useEffect(() => {
    pending = text.trim() ? add : null;
    return () => {
      pending = null;
    };
  });
  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      {fold ? (
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          onPress={() => setOpen(!open)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            backgroundColor: color.mist,
            borderRadius: radius.card,
            padding: 14,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: color.white,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="edit" tone={color.deep} size={20} />
          </View>
          <View style={{ flex: 1 }}>
            <Words label={fold.title} sub={fold.sub} />
          </View>
          <Icon name="moredown" />
        </Pressable>
      ) : null}
      {own.map((word) => (
        <Pressable
          key={word}
          accessibilityRole="button"
          accessibilityLabel={t('q.remove', { word })}
          onPress={() => onRemove(word)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: color.mint,
            borderColor: color.deep,
            borderWidth: 3,
            borderRadius: radius.card,
            paddingHorizontal: 14,
            minHeight: 52,
          }}
        >
          <Txt as="name" style={{ flex: 1 }}>
            {word}
          </Txt>
          <Icon name="close" size={22} />
        </Pressable>
      ))}
      {open ? (
        <View style={{ gap: 6 }}>
          <Txt as="name" style={{ fontSize: 15 }}>
            {label}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={text}
              onChangeText={setText}
              onSubmitEditing={add}
              onBlur={add}
              placeholder={placeholder}
              placeholderTextColor={color.ink2}
              accessibilityLabel={label}
              maxLength={60}
              returnKeyType="done"
              submitBehavior="submit"
              style={{
                flex: 1,
                minHeight: 54,
                borderWidth: 1.5,
                borderColor: '#8A958E',
                borderRadius: 18,
                paddingHorizontal: 16,
                fontFamily: face.text,
                fontSize: 17,
                color: color.ink,
              }}
            />
            <Pressable
              accessibilityRole="button"
              onPress={add}
              style={{
                minHeight: 54,
                justifyContent: 'center',
                paddingHorizontal: 22,
                borderRadius: radius.full,
                backgroundColor: text.trim() ? color.go : color.mist,
              }}
            >
              <Txt as="name" tone={text.trim() ? color.white : color.ink}>
                {t('common.add')}
              </Txt>
            </Pressable>
          </View>
        </View>
      ) : null}
      {said ? (
        <Txt as="small" accessibilityLiveRegion="polite">
          {said}
        </Txt>
      ) : null}
    </View>
  );
}

/** What the server makes of typed allergies, a moment after typing stops. */
export function useAllergyNote(text: string) {
  const [unknown, setUnknown] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      if (text.trim().length < 3) setUnknown([]);
      else
        understand({ field: 'allergies', text })
          .then((r) => live && setUnknown(r.unknown))
          .catch(() => {});
    }, 700);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text]);
  return unknown;
}
