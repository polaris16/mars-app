import React, {
  useRef,
  useCallback,
  useEffect,
  type ReactElement,
} from 'react';
import { useKeyboardAwareChat } from './useKeyboardAwareChat';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  type FlatListProps,
  type ListRenderItem,
  type ListRenderItemInfo,
  Platform,
} from 'react-native';

import { ArrowDown, Download } from 'lucide-react-native';
import type { UIMessage } from 'ai';
import { Message, MessageContent, MessageResponse } from './message';
import { BlankProvider, useBlankContext } from './blank-context';
import type { LegendListRef } from '@legendapp/list/react-native';
import { AnimatedLegendList } from '@legendapp/list/reanimated';

export type ConversationProps = React.PropsWithChildren<{ className?: string }>;

export const Conversation = ({ children, className }: ConversationProps) => (
  <BlankProvider>
    <View className={`flex-1 bg-background px-4 ${className || ''}`}>
      {children}
    </View>
  </BlankProvider>
);

export type ConversationEmptyStateProps = {
  title?: string;
  description?: string;
  icon?: ReactElement;
  className?: string;
};

export const ConversationEmptyState = ({
  title = 'Start a conversation',
  description = 'Type a message below to begin chatting',
  icon, 
  className,
}: ConversationEmptyStateProps) => (
  <View className={`flex-1  items-center justify-center   ${className || ''}`}>
    <Text className="mt-4 text-3xl font-semibold text-foreground">{title}</Text>
  </View>
);

export type ConversationContentProps = {
  messages: UIMessage[];
  renderItem?: ListRenderItem<UIMessage>;
  estimatedItemSize?: number;
} & Omit<FlatListProps<UIMessage>, 'data' | 'renderItem'>;

export const ConversationContent = ({
  messages,
  renderItem,
  estimatedItemSize = 140,
  columnWrapperStyle,
  ItemSeparatorComponent,
  stickyHeaderIndices,
  ...flatListProps
}: ConversationContentProps) => {
  const flatListRef = useRef<FlatList<UIMessage>>(null);
  const legendListRef = useRef<LegendListRef>(null);

  const defaultRenderItem = useCallback(
    ({
      item: message,
      index,
    }: Pick<ListRenderItemInfo<UIMessage>, 'item' | 'index'>) => (
      <Message role={message.role} index={index} message={message}>
        <MessageContent>
          {message.parts
            ?.filter((part) => part.type === 'text')
            .map((part, i) => (
              <MessageResponse key={i} message={message} />
            ))}
        </MessageContent>
      </Message>
    ),
    []
  );

  useKeyboardAwareChat();
  const { blankSize, messagesContainerHeight } = useBlankContext();

  const prevLengthRef = useRef(messages.length);

  useEffect(() => {
    const shouldScroll =
      messages.length > prevLengthRef.current &&
      messages[messages.length - 1].role === 'user';

    if (shouldScroll && Platform.OS !== 'web') {
      flatListRef.current?.scrollToEnd();
      legendListRef.current?.scrollToEnd();
    }
    prevLengthRef.current = messages.length;
  }, [messages]);

  // FlatList supports separator actions, element separators and arbitrary column styles.
  const needsFlatList = renderItem || columnWrapperStyle || ItemSeparatorComponent;
  const listProps = {
    data: messages,
    keyboardDismissMode: Platform.OS === 'ios' ? 'interactive' : 'on-drag',
    showsVerticalScrollIndicator: false,
    keyExtractor: (item: UIMessage) => item.id,
    scrollEventThrottle: 16,
    removeClippedSubviews: Platform.OS !== 'web',
    initialNumToRender: 15,
    windowSize: 10,
    maxToRenderPerBatch: 10,
    stickyHeaderIndices: stickyHeaderIndices?.slice(),
    contentContainerStyle: { paddingBottom: blankSize.value },
    ...flatListProps,
  } satisfies FlatListProps<UIMessage>;

  return (
    <View
      className="flex-1"
      onLayout={(e) => {
        const height = e.nativeEvent.layout.height;
        messagesContainerHeight.set(height);
      }}
    >
      {messages.length === 0 ? (
        <ConversationEmptyState />
      ) : needsFlatList ? (
        <FlatList
          ref={flatListRef}
          {...listProps}
          columnWrapperStyle={columnWrapperStyle}
          ItemSeparatorComponent={ItemSeparatorComponent}
          renderItem={renderItem ?? defaultRenderItem}
        />
      ) : (
        <AnimatedLegendList
          ref={legendListRef}
          {...listProps}
          renderItem={defaultRenderItem}
          estimatedItemSize={estimatedItemSize}
        />
      )}
    </View>
  );
};


export const ConversationScrollButton = () => (
  <TouchableOpacity
    onPress={() => {}}
    className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-primary h-11 w-11 items-center justify-center rounded-full shadow-lg"
  >
    <ArrowDown size={22} className="text-primary-foreground" />
  </TouchableOpacity>
);

export type ConversationDownloadProps = { messages: UIMessage[] };

export const ConversationDownload = ({
  messages,
}: ConversationDownloadProps) => {
  const handleDownload = useCallback(() => {
    const markdown = messages
      .map((msg) => {
        const role = msg.role === 'user' ? 'User' : 'Assistant';
        const text = msg.parts
          ?.filter((p) => p.type === 'text')
          .map((p) => p.text)
          .join('\n');
        return `**${role}:**\n${text}`;
      })
      .join('\n\n');
    Alert.alert('Download', `Markdown ready (${messages.length} messages)`);
    return markdown;
  }, [messages]);

  return (
    <TouchableOpacity
      onPress={handleDownload}
      className="absolute top-4 right-4 bg-card p-3 rounded-2xl shadow-sm"
    >
      <Download size={20} className="text-muted-foreground" />
    </TouchableOpacity>
  );
};
