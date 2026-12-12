from enum import StrEnum


class Role(StrEnum):
    ADMIN = "admin"
    OWNER = "owner"
    CARRIER = "transport"
    DRIVER = "driver"
    WAREHOUSE = "warehouse"
    RECIPIENT = "recipient"
    TRAFFIC = "traffic"
    CUSTOMS = "customs"
    ENVIRONMENT = "env"
    SAFETY = "safety"


ORGANIZATION_ROLES = {
    "platform": {Role.ADMIN},
    "importer": {Role.OWNER},
    "carrier": {Role.CARRIER, Role.DRIVER},
    "warehouse": {Role.WAREHOUSE},
    "recipient": {Role.RECIPIENT},
    "traffic": {Role.TRAFFIC},
    "customs": {Role.CUSTOMS},
    "environment": {Role.ENVIRONMENT},
    "safety": {Role.SAFETY},
}


TEAM_MANAGER_ROLES = {Role.OWNER, Role.CARRIER, Role.WAREHOUSE, Role.RECIPIENT,
                      Role.CUSTOMS, Role.ENVIRONMENT, Role.SAFETY}


class Permission(StrEnum):
    ASK_ADVISOR = "advisor.ask"
    VIEW_FLEET_DEMO = "fleet.demo.view"
    REPORT_IMPORTER = "report.importer"
    REPORT_FLEET = "report.fleet"
    REPORT_WAREHOUSE = "report.warehouse"
    REPORT_CUSTOMS = "report.customs"
    REPORT_SAFETY = "report.safety"
    REPORT_ENVIRONMENT = "report.environment"

    REQUEST_DELIVERY = "delivery.request"
    RELEASE_STOCK = "delivery.release"
    CONFIRM_DELIVERY = "delivery.confirm"
    MANAGE_TEAM = "team.create"
    MANAGE_FLEET = "fleet.dispatch"
    READ_INVENTORY = "warehouse.inventory.read"
    RECEIVE_SHIPMENT = "warehouse.receive"
    REPORT_INCIDENT = "incident.report"
    ASSESS_ENVIRONMENT = "environment.assess"
    REVIEW_INCIDENT = "incident.review"
    DRIVE_TRIP = "trip.drive"
    MANAGE_ACCESS = "access.manage"
    READ_SHIPMENTS = "shipment.read"
    CREATE_SHIPMENTS = "shipment.create"
    EDIT_SHIPMENTS = "shipment.edit"
    SUBMIT_SHIPMENTS = "shipment.submit"
    VERIFY_TRAFFIC = "traffic.verify"
    REVIEW_CUSTOMS = "customs.review"
    APPROVE_CUSTOMS = "customs.approve"
    ISSUE_PERMIT = "customs.permit.issue"
    RETURN_CUSTOMS = "customs.return"
