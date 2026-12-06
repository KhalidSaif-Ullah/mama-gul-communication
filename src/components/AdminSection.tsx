
import { StyleSheet, Text, View } from 'react-native';

type Props = {
  title: string;
  description: string;
};

export default function AdminSection({ title, description }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3FAFA',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#08777A',
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: '#707070',
    marginTop: 8,
  },
});
