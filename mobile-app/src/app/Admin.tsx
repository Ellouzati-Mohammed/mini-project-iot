
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { logout } from '../services/authService';

import { ConfirmOpenModal } from '../components/ConfirmOpenModal';
import { OpenBarrierButton } from '../components/OpenBarrierButton';
import { useParkingSocket } from '../hooks/useParkingSocket';
import { apiRequest } from '../services/api';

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
  // Connexion WebSocket et contrôle de la barrière.
  const {
    status,
    barrier,
    global,
    command,
    openBarrier,
    closeBarrier,
    reconnect,
  } = useParkingSocket();

  // Événements d'audit, lus via le Fog et rafraîchis toutes les 5 s.
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [auditError, setAuditError] = useState('');

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const data = await apiRequest('/api/audit?limit=100');
        if (!active) return;

        setEvents(
          data.items.map((log: any) => ({
            id: String(log.id),
            type: log.event_type,
            source: log.metadata?.source ?? 'Fog',
            status: log.result,
            message: log.reason ? `${log.action} : ${log.reason}` : log.action,
            timestamp: log.created_at,
          })),
        );
        setAuditError('');
      } catch (error) {
        if (active) {
          setAuditError(error instanceof Error ? error.message : 'Journal indisponible.');
        }
      }
    }

    load();
    const timer = setInterval(load, 5000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const [selectedType, setSelectedType] = useState('TOUS');
  const [selectedSource, setSelectedSource] = useState('TOUS');
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Demande d'ouverture de la barrière.
  const onOpenPress = () => {
    if (global === 'Complet') {
      setConfirmOpen(true);
    } else {
      openBarrier();
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/Login');
  };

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

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) {
      return timestamp;
    }

    return date.toLocaleString('fr-FR');
  };

  const getStatusColor = (value: string) => {
    const statusValue = value.toLowerCase();

    if (
      ['success', 'réussi', 'succes', 'ok'].includes(statusValue)
    ) {
      return '#16A34A';
    }

    if (
      ['error', 'erreur', 'failed', 'échec'].includes(statusValue)
    ) {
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
        {/* En-tête */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Smart Parking</Text>
            <Text style={styles.subtitle}>
              Espace Administration
            </Text>
          </View>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <Text style={styles.logout}>
              Déconnexion
            </Text>
          </TouchableOpacity>
        </View>

        {/* Bienvenue */}
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeTitle}>
            Tableau de bord Admin
          </Text>

          <Text style={styles.welcomeDescription}>
            Gérez le parking, contrôlez la barrière et consultez
            les événements de sécurité du système.
          </Text>
        </View>

        {/* Connexion WebSocket */}
        <View style={styles.connectionCard}>
          <View style={styles.connectionHeader}>
            <Text style={styles.connectionTitle}>
              Connexion au serveur Fog
            </Text>

            <Text
              style={[
                styles.connectionBadge,
                {
                  color:
                    status === 'open' ? '#16A34A' : '#DC2626',
                },
              ]}
            >
              {status === 'open' ? 'Connecté' : 'Déconnecté'}
            </Text>
          </View>

          {status !== 'open' && (
            <TouchableOpacity
              style={styles.reconnectButton}
              onPress={reconnect}
              activeOpacity={0.7}
            >
              <Text style={styles.reconnectText}>
                Reconnecter
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Contrôle de la barrière */}
        <View style={styles.barrierCard}>
          <Text style={styles.barrierTitle}>
            Contrôle de la barrière
          </Text>

          <View style={styles.barrierInfo}>
            <Text style={styles.infoLabel}>
              État de la barrière
            </Text>

            <Text style={styles.infoValue}>
              {barrier || 'Inconnu'}
            </Text>
          </View>

          <View style={styles.barrierInfo}>
            <Text style={styles.infoLabel}>
              État du parking
            </Text>

            <Text style={styles.infoValue}>
              {global || 'Inconnu'}
            </Text>
          </View>

          <OpenBarrierButton
            status={status}
            barrier={barrier}
            command={command}
            global={global}
            onPress={onOpenPress}
            onClose={closeBarrier}
          />
        </View>

        {/* Statistiques des événements */}
        <View style={styles.stats}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {events.length}
            </Text>

            <Text style={styles.statLabel}>
              Total événements
            </Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {filteredEvents.length}
            </Text>

            <Text style={styles.statLabel}>
              Résultats filtrés
            </Text>
          </View>
        </View>

        {/* Journal d'audit */}
        <Text style={styles.section}>
          Journal des événements
        </Text>

        <Text style={styles.label}>
          Filtrer par type
        </Text>

        {renderFilter(
          TYPES,
          selectedType,
          setSelectedType,
        )}

        <Text style={styles.label}>
          Filtrer par source
        </Text>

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
            <Text style={styles.reset}>
              Réinitialiser
            </Text>
          </TouchableOpacity>
        </View>

        {auditError !== '' && (
          <Text style={styles.label}>{auditError}</Text>
        )}

        {filteredEvents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📋</Text>

            <Text style={styles.emptyTitle}>
              Aucun événement trouvé
            </Text>

            <Text style={styles.emptyDescription}>
              Les événements d’audit apparaîtront ici lorsqu’ils
              seront transmis par le serveur Fog.
            </Text>
          </View>
        ) : (
          filteredEvents.map(event => (
            <View key={event.id} style={styles.event}>
              <View style={styles.eventHeader}>
                <Text style={styles.eventType}>
                  {event.type}
                </Text>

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

      {/* Confirmation d'ouverture */}
      <ConfirmOpenModal
        visible={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={motif => {
          setConfirmOpen(false);
          openBarrier(motif);
        }}
      />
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

  connectionCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 15,
    elevation: 2,
  },

  connectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  connectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },

  connectionBadge: {
    fontWeight: 'bold',
    fontSize: 13,
  },

  reconnectButton: {
    marginTop: 12,
    backgroundColor: '#DBEAFE',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },

  reconnectText: {
    color: '#1D4ED8',
    fontWeight: '600',
  },

  barrierCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 13,
    marginBottom: 16,
    elevation: 2,
  },

  barrierTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 15,
  },

  barrierInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  infoLabel: {
    color: '#64748B',
    fontSize: 14,
  },

  infoValue: {
    color: '#1E293B',
    fontWeight: 'bold',
    fontSize: 14,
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
