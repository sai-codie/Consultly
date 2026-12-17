package Testing;

public class TestLogin {
    public static void main(String[] args) {
        LoginService service = new LoginService();

        System.out.println("=== TEST STUDENT (NO. MATRIK) ===");
        System.out.println("Aini: " + service.authenticate("STUDENT", "311599", "aini123"));
        System.out.println("Alieya: " + service.authenticate("STUDENT", "311528", "alieya123"));
        System.out.println("Saiyidah: " + service.authenticate("STUDENT", "312120", "saiyidah123"));

        System.out.println("\n=== TEST LECTURER (STAFF ID) ===");
        System.out.println("Dr. Aisha: " + service.authenticate("LECTURER", "STF101", "lect123"));
        System.out.println("Mr. Daniel: " + service.authenticate("LECTURER", "STF102", "lect123"));
        System.out.println("Dr. Mazni: " + service.authenticate("LECTURER", "STF103", "lect123"));

        System.out.println("\n=== TEST LOGIN GUNA EMEL & PASSWORD SALAH ===");
        System.out.println("Aini (Emel): " + service.authenticate("STUDENT", "aini@student.uum.edu.my", "aini123"));
        System.out.println("Dr. Aisha (Emel): " + service.authenticate("LECTURER", "aisha.rahman@uum.edu.my", "lect123"));
        System.out.println("Wrong Password: " + service.authenticate("STUDENT", "311599", "salah123"));
    }
}