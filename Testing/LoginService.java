package Testing;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

public class LoginService {

    public String authenticate(String role, String identifier, String password) {
        String cleanRole = role == null ? "" : role.trim().toUpperCase();
        String cleanId = identifier == null ? "" : identifier.trim();
        String cleanPass = password == null ? "" : password.trim();

        String sql;
        if ("STUDENT".equals(cleanRole)) {
            sql = "SELECT u.userID, u.name, u.email, u.role, s.matricNo " +
                  "FROM USER u " +
                  "JOIN STUDENT s ON u.userID = s.userID " +
                  "WHERE (s.matricNo = ? OR u.email = ?) " +
                  "AND u.password = ? " +
                  "AND u.role = 'STUDENT'";
        } else if ("LECTURER".equals(cleanRole)) {
            sql = "SELECT u.userID, u.name, u.email, u.role, l.staffID " +
                  "FROM USER u " +
                  "JOIN LECTURER l ON u.userID = l.userID " +
                  "WHERE (l.staffID = ? OR u.email = ?) " +
                  "AND u.password = ? " +
                  "AND u.role = 'LECTURER'";
        } else {
            return "INVALID_ROLE";
        }

        try (Connection conn = DBConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setString(1, cleanId);
            ps.setString(2, cleanId);
            ps.setString(3, cleanPass);

            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return "SUCCESS:" + rs.getString("role") + ":" + rs.getString("name");
                }
            }
        } catch (SQLException e) {
            e.printStackTrace();
            return "DB_ERROR";
        }

        return "INVALID_CREDENTIALS";
    }
}