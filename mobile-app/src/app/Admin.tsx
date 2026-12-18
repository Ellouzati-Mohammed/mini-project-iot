
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';

type AuditEvent = {
  id: string;
  type: string;
  source: string;
  status: string;
  message: string;
  timestamp: string;
};

const TYPES = [
  'TOUS',
  'CONNEXION',
  'COUPURE',
  'TENTATIVE',
  'ERREUR',
];

const SOURCES = [
  'TOUS',
  'PC1',
  'PC2',
  'Fog',
  'Mobile',
  'Objet non autorisé',
];

export default function Admin() {
  // Données temporaires : à remplacer par les événements reçus du Fog.
  const [events] = useState<AuditEvent[]>([]);

  const [selectedType, setSelectedType] = useState('TOUS');
  const [selectedSource, setSelectedSource] = useState('TOUS');

  const filteredEvents = useMemo(() => {
    return events.filter(event => {
      const typeMatch =
        selectedType === 'TOUS' ||
        event.type.toUpperCase() === selectedType;

      const sourceMatch =
        selectedSource === 'TOUS' ||
        event.source.toLowerCase() === selectedSource.toLowerCase();

      return typeMatch && sourceMatch;
    });
  }, [events, selectedType, selectedSource]);

  const handleLogout = () => {
    router.replace('/Login');
  };

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) {
      return timestamp;
    }

    return date.toLocaleString('fr-FR');
  };

  const getStatusColor = (status: string) => {
    const value = status.toLowerCase();

    if (['success', 'réussi', 'succes', 'ok'].includes(value)) {
      return '#16A34A';
    }

    if (['error', 'erreur', 'failed', 'échec'].includes(value)) {
      return '#DC2626';
    }

    return '#D97706';
  };

  const renderFilter = (
    values: string[],
    selected: string,
    onSelect: (value: string) => void,
  ) => (
    <View style={styles.filters}>
      {values.map(value => (
        <TouchableOpacity
          key={value}
          style={[
            styles.filter,
            selected === value && styles.activeFilter,
          ]}
          onPress={() => onSelect(value)}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.filterText,
              selected === value && styles.activeText,
            ]}
          >
            {value}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Smart Parking</Text>
            <Text style={styles.subtitle}>Espace Administration</Text>
          </View>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <Text style={styles.logout}>Déconnexion</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeTitle}>Tableau de bord Admin</Text>
          <Text style={styles.welcomeDescription}>
            Consultez les événements et les traces de sécurité du système.
          </Text>
        </View>

        <View style={styles.stats}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{events.length}</Text>
            <Text style={styles.statLabel}>Total événements</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{filteredEvents.length}</Text>
            <Text style={styles.statLabel}>Résultats filtrés</Text>
          </View>
        </View>

        <Text style={styles.section}>Journal des événements</Text>

        <Text style={styles.label}>Filtrer par type</Text>

        {renderFilter(
          TYPES,
          selectedType,
          setSelectedType,
        )}

        <Text style={styles.label}>Filtrer par source</Text>

        {renderFilter(
          SOURCES,
          selectedSource,
          setSelectedSource,
        )}

        <View style={styles.eventsHeader}>
          <Text style={styles.section}>
            Événements ({filteredEvents.length})
          </Text>

          <TouchableOpacity
            onPress={() => {
              setSelectedType('TOUS');
              setSelectedSource('TOUS');
            }}
          >
            <Text style={styles.reset}>Réinitialiser</Text>
          </TouchableOpacity>
        </View>

        {filteredEvents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>
              Aucun événement trouvé
            </Text>
            <Text style={styles.emptyDescription}>
              Les événements d'audit apparaîtront ici lorsqu'ils seront
              transmis par le serveur Fog.
            </Text>
          </View>
        ) : (
          filteredEvents.map(event => (
            <View key={event.id} style={styles.event}>
              <View style={styles.eventHeader}>
                <Text style={styles.eventType}>{event.type}</Text>

                <Text style={styles.source}>
                  {event.source}
                </Text>
              </View>

              <Text style={styles.message}>
                {event.message}
              </Text>

              <Text
                style={[
                  styles.status,
                  { color: getStatusColor(event.status) },
                ]}
              >
                Statut : {event.status}
              </Text>

              <Text style={styles.date}>
                {formatDate(event.timestamp)}
              </Text>
            </View>
          ))
        )}

        <Text style={styles.footer}>
          Smart Parking — Administration
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F7FB',
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 35,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1E3A8A',
  },
  subtitle: {
    color: '#64748B',
    marginTop: 5,
  },
  logoutButton: {
    backgroundColor: '#FEE2E2',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  logout: {
    color: '#DC2626',
    fontWeight: '600',
  },
  welcomeCard: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 13,
    marginBottom: 15,
    elevation: 2,
  },
  welcomeTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  welcomeDescription: {
    color: '#64748B',
    marginTop: 8,
    lineHeight: 20,
  },
  stats: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
  },
  statNumber: {
    fontSize: 27,
    fontWeight: 'bold',
    color: '#2563EB',
  },
  statLabel: {
    color: '#64748B',
    marginTop: 6,
    fontSize: 12,
    textAlign: 'center',
  },
  section: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#1E293B',
    marginVertical: 15,
  },
  label: {
    fontWeight: '600',
    color: '#334155',
    marginBottom: 10,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  filter: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
  },
  activeFilter: {
    backgroundColor: '#2563EB',
  },
  filterText: {
    color: '#334155',
    fontSize: 12,
  },
  activeText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  eventsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reset: {
    color: '#2563EB',
    fontWeight: '600',
    fontSize: 13,
  },
  event: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 1,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventType: {
    fontWeight: 'bold',
    color: '#1E3A8A',
  },
  source: {
    color: '#64748B',
    fontSize: 12,
  },
  message: {
    marginTop: 12,
    color: '#334155',
    lineHeight: 20,
  },
  status: {
    marginTop: 9,
    fontWeight: '600',
  },
  date: {
    marginTop: 9,
    color: '#94A3B8',
    fontSize: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 25,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 30,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#334155',
  },
  emptyDescription: {
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  footer: {
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 30,
    fontSize: 12,
  },
});
