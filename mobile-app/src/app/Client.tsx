
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';

import { ActivityFeed } from '../components/ActivityFeed';
import { ConfirmOpenModal } from '../components/ConfirmOpenModal';
import { Header } from '../components/Header';
import { OccupancyBar } from '../components/OccupancyBar';
import { OpenBarrierButton } from '../components/OpenBarrierButton';
import ParkingSpotRow from '../components/ParkingSpotRow';
import { SearchBar } from '../components/SearchBar';
import StatCard from '../components/StatCard';
import { StatusPanel } from '../components/StatusPanel';
import { useParkingSocket } from '../hooks/useParkingSocket';
import { useTheme } from '../theme';

export default function Client() {
  const t = useTheme();

  const {
    url,
    status,
    spots,
    barrier,
    global,
    lastUpdate,
    events,
    command,
    openBarrier,
    closeBarrier,
    reconnect,
  } = useParkingSocket();

  const [query, setQuery] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Déconnexion du compte mobile.
  const handleLogout = () => {
    router.replace('/Login');
  };

  // Confirmation si le parking est complet.
  const onOpenPress = () => {
    if (global === 'Complet') {
      setConfirmOpen(true);
    } else {
      openBarrier();
    }
  };

  // Statistiques du parking.
  const total = spots.length;

  const freeCount = spots.filter(
    s => s.state === 'Libre'
  ).length;

  const occupiedCount = spots.filter(
    s => s.state === 'Occupée'
  ).length;

  const offlineCount = total - freeCount - occupiedCount;

  // Recherche des places.
  const filteredSpots = useMemo(() => {
    const q = query.trim().toLowerCase();

    return spots.filter(
      s =>
        s.id.toLowerCase().includes(q) ||
        s.state.toLowerCase().includes(q)
    );
  }, [query, spots]);

  const waiting = lastUpdate === null;
  const stale = status !== 'open' && !waiting;

  // Serveur Fog non configuré.
  if (!url) {
    return (
      <SafeAreaView
        style={[
          styles.safeArea,
          { backgroundColor: t.bg },
        ]}
      >
        <StatusBar
          style={t.scheme === 'dark' ? 'light' : 'dark'}
        />

        <View style={styles.topHeader}>
          <View>
            <Text style={[styles.appTitle, { color: t.text }]}>
              Smart Parking
            </Text>
            <Text style={{ color: t.textMuted }}>
              Espace Client
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleLogout}
            style={styles.logoutButton}
          >
            <Text style={styles.logoutText}>Déconnexion</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.center}>
          <Text style={[styles.centerTitle, { color: t.text }]}>
            Serveur non configuré
          </Text>

          <Text style={[styles.centerText, { color: t.textMuted }]}>
            Définissez EXPO_PUBLIC_FOG_WS_URL dans votre fichier .env
            puis relancez Expo.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: t.bg },
      ]}
    >
      <StatusBar
        style={t.scheme === 'dark' ? 'light' : 'dark'}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={reconnect}
            tintColor={t.primary}
          />
        }
      >
        {/* En-tête Client */}
        <View style={styles.topHeader}>
          <View>
            <Text style={[styles.appTitle, { color: t.text }]}>
              Smart Parking
            </Text>

            <Text style={{ color: t.textMuted }}>
              Espace Client
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleLogout}
            style={styles.logoutButton}
            activeOpacity={0.7}
          >
            <Text style={styles.logoutText}>
              Déconnexion
            </Text>
          </TouchableOpacity>
        </View>

        {/* État de connexion */}
        <Header
          status={status}
          lastUpdate={lastUpdate}
        />

        {/* Connexion perdue */}
        {status === 'closed' ? (
          <Pressable
            onPress={reconnect}
            accessibilityRole="button"
            style={[
              styles.banner,
              { backgroundColor: t.badBg },
            ]}
          >
            <Text style={[styles.bannerTitle, { color: t.bad }]}>
              {waiting
                ? 'Serveur injoignable'
                : 'Connexion perdue — données figées'}
            </Text>

            <Text style={[styles.bannerText, { color: t.textMuted }]}>
              Reconnexion automatique à {url}.
              Touchez pour réessayer maintenant.
            </Text>
          </Pressable>
        ) : null}

        {/* Chargement */}
        {waiting && status !== 'closed' ? (
          <View style={styles.loading}>
            <ActivityIndicator color={t.primary} />

            <Text style={[styles.centerText, { color: t.textMuted }]}>
              En attente des données du parking…
            </Text>
          </View>
        ) : null}

        {/* Tableau de bord */}
        {!waiting || spots.length > 0 ? (
          <View style={stale && styles.stale}>
            <SearchBar
              value={query}
              onChangeText={setQuery}
            />

            {/* Statistiques */}
            <View style={styles.statsZone}>
              <StatCard
                value={total}
                label="Total"
                tone="info"
                note={
                  offlineCount > 0
                    ? `${offlineCount} hors ligne`
                    : undefined
                }
              />

              <StatCard
                value={freeCount}
                label="Libres"
                tone="good"
              />

              <StatCard
                value={occupiedCount}
                label="Occupées"
                tone="bad"
              />
            </View>

            {/* Occupation */}
            <OccupancyBar
              occupied={occupiedCount}
              total={total}
            />

            {/* État de la barrière et du parking */}
            <StatusPanel
              barrier={barrier}
              global={global}
              freeCount={freeCount}
              total={total}
            />

            {/* Liste des places */}
            <View
              style={[
                styles.listZone,
                {
                  backgroundColor: t.surface,
                  borderColor: t.border,
                },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: t.text }]}>
                Places de stationnement
              </Text>

              {filteredSpots.length === 0 ? (
                <Text style={[styles.empty, { color: t.textMuted }]}>
                  {total === 0
                    ? 'Aucune place reçue pour le moment.'
                    : 'Aucune place ne correspond à votre recherche.'}
                </Text>
              ) : (
                filteredSpots.map((spot, i) => (
                  <ParkingSpotRow
                    key={spot.id}
                    spot={spot}
                    isLast={i === filteredSpots.length - 1}
                  />
                ))
              )}
            </View>

            {/* Activité */}
            <ActivityFeed events={events} />
          </View>
        ) : null}
      </ScrollView>

      {/* Commandes de la barrière */}
      <View
        style={[
          styles.actionsZone,
          {
            backgroundColor: t.bg,
            borderTopColor: t.border,
          },
        ]}
      >
        <OpenBarrierButton
          status={status}
          barrier={barrier}
          command={command}
          global={global}
          onPress={onOpenPress}
          onClose={closeBarrier}
        />
      </View>

      {/* Confirmation ouverture */}
      <ConfirmOpenModal
        visible={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          openBarrier();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },

  content: {
    padding: 20,
    paddingBottom: 12,
  },

  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },

  appTitle: {
    fontSize: 23,
    fontWeight: '800',
  },

  logoutButton: {
    backgroundColor: '#FEE2E2',
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 8,
  },

  logoutText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '700',
  },

  center: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    gap: 8,
  },

  centerTitle: {
    fontSize: 20,
    fontWeight: '800',
  },

  centerText: {
    fontSize: 14,
    lineHeight: 20,
  },

  loading: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 48,
  },

  banner: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    gap: 2,
  },

  bannerTitle: {
    fontSize: 14,
    fontWeight: '800',
  },

  bannerText: {
    fontSize: 12,
  },

  stale: {
    opacity: 0.55,
  },

  statsZone: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },

  listZone: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
  },

  empty: {
    fontSize: 14,
    paddingVertical: 12,
  },

  actionsZone: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
