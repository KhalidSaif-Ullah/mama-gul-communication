
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

type AppHeaderProps = {
  onAccount?: () => void;
  onLogout: () => void;
};

export default function AppHeader({ onAccount, onLogout }: AppHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <Image
          source={require('../../assets/images/mama-gul-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <View>
          <Text style={styles.brandName}>MAMA GUL</Text>
          <Text style={styles.subtitle}>COMMUNICATION</Text>
        </View>
      </View>

      <View style={styles.actions}>
        {onAccount ? (
          <Pressable onPress={onAccount} style={styles.accountButton}>
            <Text style={styles.accountText}>Account</Text>
          </Pressable>
        ) : null}

        <Pressable onPress={onLogout} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Logout</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 76,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#DCECEC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logo: {
    width: 44,
    height: 48,
  },
  brandName: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: '#08777A',
  },
  subtitle: {
    fontSize: 7,
    fontWeight: '700',
    letterSpacing: 1.3,
    color: '#079FA3',
    marginTop: 3,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  accountButton: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#E8F6F6',
  },
  accountText: {
    color: '#08777A',
    fontSize: 12,
    fontWeight: '800',
  },
  logoutButton: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#08777A',
  },
  logoutText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
});
